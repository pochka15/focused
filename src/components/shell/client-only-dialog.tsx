import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSyncStore } from "@/lib/stores/sync-store";

export function ClientOnlyDialog() {
  const open = useSyncStore((s) => s.clientOnlyOpen);
  const setOpen = useSyncStore((s) => s.setClientOnlyOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="text-center">
        <div aria-hidden className="text-7xl leading-none">
          🤷‍♂️
        </div>
        <DialogHeader className="items-center">
          <DialogTitle>This one's browser-only</DialogTitle>
          <DialogDescription>
            This app runs purely in your browser, with no external servers, so
            there is no AI over here. Run it on your machine with the local
            server to get the hints. The code is on{" "}
            <a
              href="https://github.com/pochka15/focused"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            .
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button onClick={() => setOpen(false)}>Ok, whatever</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
