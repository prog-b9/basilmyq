import type { FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Puts a Server Action's `fieldErrors` back onto the fields that raised them.
 * The server runs the same Zod schema as the form, so its keys are field paths.
 */
export function applyFieldErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  fieldErrors: Record<string, string> | undefined,
): void {
  if (!fieldErrors) return;

  for (const [field, message] of Object.entries(fieldErrors)) {
    form.setError(field as never, { type: "server", message });
  }
}
