'use client';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@kit/ui/alert-dialog';

export type Question = {
  title: string;
  description?: string;
  /** The button that goes ahead, named after what it does. */
  action: string;
  run: () => void;
};

/** Only for what undo cannot bring back. Everything else happens at once. */
export function ConfirmDialog({
  question,
  close,
}: {
  question: Question | undefined;
  close: () => void;
}) {
  return (
    <AlertDialog open={!!question} onOpenChange={(open) => !open && close()}>
      {question && (
        <AlertDialogContent>
          <AlertDialogTitle>{question.title}</AlertDialogTitle>
          {question.description && (
            <AlertDialogDescription>
              {question.description}
            </AlertDialogDescription>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                close();
                question.run();
              }}
            >
              {question.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
