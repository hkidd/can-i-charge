-- Pilot allowances are configurable independently of the checkout price.
create table public.publisher_plans (
    name text primary key,
    api_limit integer not null check (api_limit >= 0),
    widget_limit integer not null check (widget_limit >= 0)
);
insert into public.publisher_plans values ('free', 100, 500), ('pilot', 31000, 10000);

create table public.publisher_accounts (
    -- Verified owner email is shared by free signup and paid checkout.
    customer text primary key,
    developer_key_hash bytea unique,
    widget_id uuid not null unique default gen_random_uuid(),
    plan text not null default 'pilot' references public.publisher_plans,
    origins text[] not null default '{}'
);
create index publisher_active_customer on public.api_keys (lower(email)) where status = 'active';

create table public.publisher_usage (
    customer text references public.publisher_accounts,
    month date not null,
    channel text not null check (channel in ('api','widget')),
    requests integer not null default 0,
    primary key (customer, month, channel)
);
-- Each bucket occupies a single row across successive windows.
create table public.score_request_windows (
    bucket text primary key,
    minute timestamptz not null,
    requests integer not null
);
alter table public.publisher_plans enable row level security;
alter table public.publisher_accounts enable row level security;
alter table public.publisher_usage enable row level security;
alter table public.score_request_windows enable row level security;
revoke all on public.publisher_plans, public.publisher_accounts, public.publisher_usage,
    public.score_request_windows from public, anon, authenticated;
grant select, insert, update on public.publisher_plans, public.publisher_accounts, public.publisher_usage,
    public.score_request_windows to service_role;

create function public.allow_score_burst(p_bucket text, p_limit integer)
returns boolean language plpgsql set search_path = '' as $$
declare current_minute timestamptz := date_trunc('minute', now());
begin
    insert into public.score_request_windows as w values (p_bucket, current_minute, 1)
    on conflict (bucket) do update set minute = current_minute,
        requests = case when w.minute = current_minute then w.requests + 1 else 1 end
    where w.minute <> current_minute or w.requests < p_limit;
    return found;
end;
$$;

-- Use the existing active key as the source of subscription access, including revocation.
create function public.publisher_account_for_key(p_key text)
returns text language plpgsql set search_path = '' as $$
declare account_id text;
begin
    select lower(email) into account_id
    from public.api_keys where api_key = p_key and status = 'active';
    if account_id is not null then
        insert into public.publisher_accounts(customer) values (account_id) on conflict do nothing;
    end if;
    if account_id is null then
        select customer into account_id from public.publisher_accounts
        where developer_key_hash = sha256(convert_to(p_key, 'UTF8'));
    end if;
    return account_id;
end;
$$;

create function public.publisher_access(
    p_channel text, p_credential text, p_origin text, p_charge boolean
) returns jsonb language plpgsql set search_path = '' as $$
declare
    account_id text;
    contact text;
    allowance integer;
    used integer;
    period date := date_trunc('month', now() at time zone 'UTC')::date;
    reset_at date := (period + interval '1 month')::date;
begin
    if p_channel = 'api' then
        account_id := public.publisher_account_for_key(p_credential);
    elsif p_channel = 'widget' then
        select customer into account_id from public.publisher_accounts
        where widget_id = p_credential::uuid and p_origin = any(origins);
    else
        raise exception 'Unknown usage channel';
    end if;

    if account_id is null then return jsonb_build_object('status', 401); end if;
    contact := account_id;
    select case when p_channel = 'api' then p.api_limit else p.widget_limit end into strict allowance
    from public.publisher_accounts a join public.publisher_plans p on p.name =
        case when exists(select 1 from public.api_keys where lower(email) = a.customer and status = 'active')
             then a.plan else 'free' end
    where a.customer = account_id;

    if p_charge and allowance > 0 then
        insert into public.publisher_usage as u values (account_id, period, p_channel, 1)
        on conflict (customer, month, channel) do update set requests = u.requests + 1
        where u.requests < allowance returning requests into used;
    elsif not p_charge then
        select coalesce(max(requests), 0) into used from public.publisher_usage
        where customer = account_id and month = period and channel = p_channel;
    end if;
    if used is null or (not p_charge and used >= allowance) then
        return jsonb_build_object('status', 429, 'reset', reset_at);
    end if;
    if not p_charge and not public.allow_score_burst(p_channel || ':' || account_id,
        case when p_channel = 'api' then 120 else 600 end) then
        return jsonb_build_object('status', 429, 'reset', date_trunc('minute', now()) + interval '1 minute');
    end if;
    return jsonb_build_object('status', 200, 'remaining', allowance - used, 'limit', allowance, 'reset', reset_at,
        'notify', case when p_charge and used = ceil(allowance * 0.8) then contact end);
end;
$$;
revoke all on function public.allow_score_burst(text,integer), public.publisher_account_for_key(text),
    public.publisher_access(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.allow_score_burst(text,integer), public.publisher_account_for_key(text),
    public.publisher_access(text,text,text,boolean) to service_role;
notify pgrst, 'reload schema';

-- Only the server supplies the verified owner email. Rotation shares the webhook's
-- subscription lock so a concurrent renewal cannot restore a retired key.
create function public.manage_publisher(p_email text, p_origins text[] default null, p_new_key text default null, p_add_origin text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    selected public.api_keys;
    owner public.publisher_accounts;
    limits public.publisher_plans;
    period date := date_trunc('month', now() at time zone 'UTC')::date;
    totals jsonb;
begin
    select * into selected from public.api_keys where lower(email) = lower(p_email) and status = 'active'
        order by created_at desc, api_key limit 1;
    if p_new_key is not null and selected.api_key is not null then
        perform pg_advisory_xact_lock(hashtextextended(coalesce(selected.polar_subscription_id::text, selected.api_key), 0));
        update public.api_keys set api_key = p_new_key where api_key = selected.api_key and status = 'active';
        if not found then raise exception 'Subscription changed. Reload your account.'; end if;
        update public.subscription_access set api_key = p_new_key
            where subscription_id = selected.polar_subscription_id::text and api_key = selected.api_key;
        selected.api_key := p_new_key;
    end if;
    insert into public.publisher_accounts(customer) values (lower(p_email)) on conflict do nothing;
    select * into strict owner from public.publisher_accounts where customer = lower(p_email) for update;
    if p_new_key is not null then
        -- Paid keys follow the subscription lifecycle. A developer key issued
        -- before checkout also works with the account's upgraded allowance.
        update public.publisher_accounts set developer_key_hash =
            case when selected.api_key is null then sha256(convert_to(p_new_key, 'UTF8')) end
        where customer = owner.customer returning * into owner;
    end if;
    if p_add_origin is not null and not p_add_origin = any(owner.origins) then
        if cardinality(owner.origins) >= 20 then return jsonb_build_object('sitesFull', true); end if;
        p_origins := array_append(owner.origins, p_add_origin);
    end if;
    if p_origins is not null then
        update public.publisher_accounts set origins = p_origins where customer = owner.customer returning * into owner;
    end if;
    select * into strict limits from public.publisher_plans
        where name = case when selected.api_key is null then 'free' else owner.plan end;
    select jsonb_object_agg(channel, requests) into totals from public.publisher_usage
        where customer = owner.customer and month = period;
    return jsonb_build_object('plan', limits.name, 'hasKey', selected.api_key is not null or owner.developer_key_hash is not null, 'installed', exists(
        select 1 from public.publisher_usage where customer = owner.customer and channel = 'widget' and requests > 0
    ), 'widgetId', owner.widget_id, 'origins', owner.origins,
        'apiLimit', limits.api_limit, 'widgetLimit', limits.widget_limit, 'usage', coalesce(totals, '{}'::jsonb),
        'reset', (period + interval '1 month')::date);
end;
$$;
revoke all on function public.manage_publisher(text,text[],text,text) from public, anon, authenticated;
grant execute on function public.manage_publisher(text,text[],text,text) to service_role;
