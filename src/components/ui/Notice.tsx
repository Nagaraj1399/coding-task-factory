import { CircleAlert } from 'lucide-react';

export interface NoticeProps {
  readonly title: string;
  readonly message: string;
}

/** Error notice: says what happened, in the interface's voice. */
export function Notice({ title, message }: Readonly<NoticeProps>) {
  return (
    <div role="alert" className="flex gap-sm rounded-md border border-error bg-error-container px-lg py-md text-on-error-container">
      <CircleAlert className="size-[20px] shrink-0 mt-[2px]" aria-hidden="true" />
      <div className="flex flex-col gap-xs min-w-0">
        <p className="text-body-base font-semibold">{title}</p>
        <p className="font-code text-code break-words">{message}</p>
      </div>
    </div>
  );
}
