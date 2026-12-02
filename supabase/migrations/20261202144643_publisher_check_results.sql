create table public.publisher_check_results (
    name text primary key,
    status text not null,
    detail text not null,
    checked_at timestamptz not null default now()
);
alter table public.publisher_check_results enable row level security;
revoke all on public.publisher_check_results from public, anon, authenticated;
grant select, insert, update on public.publisher_check_results to service_role;

-- Only the service can ask for the last billing event. Never return a key.
create function public.publisher_check_billing(p_email text)
returns table(active boolean, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
    select s.active, s.updated_at from public.subscription_access s
    join public.api_keys k on k.polar_subscription_id::text = s.subscription_id
    where lower(k.email) = lower(p_email) order by s.updated_at desc limit 1;
$$;
revoke all on function public.publisher_check_billing(text) from public, anon, authenticated;
grant execute on function public.publisher_check_billing(text) to service_role;
