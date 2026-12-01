import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'

export default function FormSelect({ className = '', ...props }: ComponentProps<'select'>) {
    return <span className="form-select">
        <select {...props} className={className}/>
        <ChevronDown aria-hidden="true" size={16}/>
    </span>
}
