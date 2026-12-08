// Props for a Mantine input, which draws the label and the error and links them. The message
// names the field, and is announced when it appears.
export const fieldError = (name: string, error?: string) => ({
  error: error && `${name} ${error}`,
  errorProps: { role: 'alert' },
})
