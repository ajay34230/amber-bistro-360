import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { TABLE_INFO } from '../scene/layout';
import { Button } from '../design/Button';

// P06 table card. Shows layout facts only. It never claims availability or occupancy.
interface Props { tableId: string; onClose: () => void; onSit: (id: string) => void }

export function TableCard({ tableId, onClose, onSit }: Props) {
  const info = TABLE_INFO.find(t => t.id === tableId);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [tableId]);
  if (!info) return null;
  return (
    <aside
      aria-labelledby="table-card-title"
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    >
      <h2 id="table-card-title" ref={heading} tabIndex={-1}>{info.label}</h2>
      <p>{info.zone}. Seats up to {info.seats}.</p>
      <p>Accessibility: {info.accessibility}</p>
      <p>Availability is not shown here. Check it when you reserve.</p>
      <p>The layout is illustrative. Actual table positions may differ slightly.</p>
      <p>To order from your table, scan the QR code at the table or enter the table code from staff.</p>
      <p>
        <Button onClick={() => onSit(info.id)}>Explore seat</Button>{' '}
        <Button onClick={onClose}>Close table details</Button>
      </p>
      <p>
        <Link to={`/reserve?table=${info.id}`}>Reserve this table (a preference, not a guarantee)</Link>{' · '}
        <Link to="/menu">Browse menu</Link>
      </p>
    </aside>
  );
}
