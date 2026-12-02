// Shows a failed action as a toast
export function useErrorToast() {
  const toast = useToast()
  return (message: string) =>
    toast.add({ title: message, color: 'error', icon: 'i-lucide-circle-alert' })
}
