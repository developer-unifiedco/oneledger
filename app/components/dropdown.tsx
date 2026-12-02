import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectItemIndicator,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Icon } from "../dashboard/ledger-icon";

export type DropdownOption<Value extends string> = {
  value: Value;
  label: string;
  detail?: string;
};

export function Dropdown<Value extends string>({
  label,
  value,
  onChange,
  options,
  search,
  id,
  invalid,
  describedBy,
  disabled,
  placeholder,
  appearance = "field",
}: {
  label: string;
  value: Value | null;
  onChange: (value: Value) => void;
  options: DropdownOption<Value>[];
  search?: string;
  id?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  placeholder?: string;
  appearance?: "field" | "compact" | "title";
}) {
  return (
    <Select<Value>
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      items={options}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`ledger-dropdown ledger-dropdown-${appearance} inline-flex max-w-full items-center justify-between gap-2 text-left`}
      >
        <SelectValue
          placeholder={placeholder ?? "Choose an option"}
          className="min-w-0 truncate"
        />
        <span aria-hidden="true" className="shrink-0">
          <Icon name="down" size={14} />
        </span>
      </SelectTrigger>
      <SelectContent
        align="start"
        sideOffset={7}
        className="ledger-dropdown-popup rounded-xl border border-stone-200 bg-white p-1.5 text-sm text-stone-900 shadow-xl"
      >
        {search && (
          <div className="ledger-dropdown-search mx-1 my-1 flex items-center gap-2 rounded-lg bg-stone-100 px-2.5">
            <Icon name="search" size={16} />
            <SelectInput
              aria-label={search}
              placeholder={search + "…"}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent"
            />
          </div>
        )}
        <SelectEmpty className="px-3 py-3 text-sm text-stone-600">
          No matches.
        </SelectEmpty>
        <SelectList className="ledger-dropdown-list">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              label={option.label}
              aria-label={option.label}
              className="ledger-dropdown-option flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2"
            >
              <span className="min-w-0 flex-1 break-words">{option.label}</span>
              {option.detail && (
                <span className="shrink-0 text-xs tabular-nums text-stone-600">
                  {option.detail}
                </span>
              )}
              <SelectItemIndicator className="shrink-0">
                <Icon name="check" size={14} />
              </SelectItemIndicator>
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}
