import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Runs a server action, refreshes the affected lists and tells the user what happened. */
export function useAction<TIn, TOut>(
  call: (opts: { data: TIn }) => Promise<TOut>,
  refresh: string[],
  success?: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TIn) => call({ data: input }),
    onSuccess: async () => {
      await Promise.all(refresh.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      if (success) toast.success(success);
    },
    onError: (error) => {
      toast.error(error instanceof Error && error.message ? error.message : "Das hat leider nicht geklappt.");
    },
  });
}
