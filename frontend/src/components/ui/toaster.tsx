import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";

const TOAST_ICONS = {
  default: { Icon: Info, className: "bg-primary/10 text-primary" },
  success: { Icon: CheckCircle2, className: "bg-success/10 text-success" },
  destructive: { Icon: AlertCircle, className: "bg-destructive/10 text-destructive" },
};

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const { Icon, className } = TOAST_ICONS[props.variant ?? "default"];
        return (
          <Toast key={id} {...props}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${className}`}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <div className="grid min-w-0 flex-1 gap-1 self-center">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
