import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmProps {
  open: boolean;
  title: string;
  consequence: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Safe default: the first (focused) button keeps the data. Consequence text explains what will happen.
export function ConfirmDialog({ open, title, consequence, confirmLabel, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p>{consequence}</p>
      <Button onClick={onCancel}>Keep items</Button>{' '}
      <Button onClick={onConfirm}>{confirmLabel}</Button>
    </Modal>
  );
}
