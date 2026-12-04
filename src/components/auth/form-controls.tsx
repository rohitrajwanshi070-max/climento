"use client";

import Link from "next/link";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/utils/cn";

const inputBase =
  "block h-12 w-full rounded-lg border bg-white px-4 text-base text-midnight placeholder:text-slate-400 focus:outline-none focus:ring-2";

function inputClass(hasError: boolean): string {
  return cn(inputBase, hasError ? "border-red-600 focus:ring-red-200" : "border-midnight/20 focus:border-midnight focus:ring-peach");
}

function describedBy(ids: Array<string | null>): string | undefined {
  const list = ids.filter(Boolean).join(" ");
  return list || undefined;
}

interface FieldBase {
  label: string;
  name: string;
  error?: string | undefined;
  hint?: string | undefined;
}

type InputExtras = Omit<ComponentProps<"input">, "name" | "type" | "id" | "className" | "aria-invalid" | "aria-describedby">;

export function TextField({
  label,
  name,
  type = "text",
  error,
  hint,
  ...rest
}: FieldBase & InputExtras & { type?: "text" | "email" | "tel" | "number" }) {
  const id = useId();
  const hintId = hint && !error ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-midnight">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy([hintId, errorId])}
        className={cn("mt-1.5", inputClass(Boolean(error)))}
        {...rest}
      />
      {hintId ? (
        <p id={hintId} className="mt-1.5 text-sm text-slate-600">
          {hint}
        </p>
      ) : null}
      {errorId ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({
  label,
  name,
  error,
  hint,
  ...rest
}: FieldBase & Omit<InputExtras, "defaultValue" | "value">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const hintId = hint && !error ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-midnight">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy([hintId, errorId])}
          className={cn(inputClass(Boolean(error)), "pr-20")}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 rounded-r-lg px-4 text-sm font-semibold text-midnight/70 hover:text-midnight focus-visible:outline focus-visible:outline-2 focus-visible:outline-midnight"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hintId ? (
        <p id={hintId} className="mt-1.5 text-sm text-slate-600">
          {hint}
        </p>
      ) : null}
      {errorId ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** New password plus its confirmation, with the password rule shown once. */
export function PasswordPairFields({
  passwordLabel = "Password",
  errors,
}: {
  passwordLabel?: string;
  errors?: Record<string, string> | undefined;
}) {
  return (
    <>
      <PasswordField
        label={passwordLabel}
        name="password"
        autoComplete="new-password"
        hint="At least 10 characters, with a letter and a number."
        error={errors?.password}
      />
      <PasswordField label="Repeat password" name="confirmPassword" autoComplete="new-password" error={errors?.confirmPassword} />
    </>
  );
}

export function SelectField({
  label,
  name,
  options,
  placeholder = "Choose one",
  error,
  defaultValue,
}: FieldBase & {
  options: ReadonlyArray<{ value: string; label: string }>;
  placeholder?: string;
  defaultValue?: string | undefined;
}) {
  const id = useId();
  const errorId = error ? `${id}-error` : null;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-midnight">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? ""}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy([errorId])}
        className={cn("mt-1.5", inputClass(Boolean(error)))}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {errorId ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TermsField({ error }: { error?: string | undefined }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700">
        <input id={id} name="acceptTerms" type="checkbox" className="mt-1 h-4 w-4 rounded border-midnight/30 accent-midnight" />
        <span>
          I agree to the{" "}
          <Link href="/terms" className="font-semibold text-midnight underline underline-offset-2">
            Terms
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" className="font-semibold text-midnight underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ children, pendingLabel = "Please wait..." }: { children: ReactNode; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonStyles({ variant: "dark", size: "lg", className: "w-full" })}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-4 py-3 text-sm leading-relaxed",
        tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900",
      )}
    >
      {children}
    </div>
  );
}
