import { BAR_ISLAND, COUNTER, DOOR, LOW_TABLE, MACHINES, POOL, ROOM, SOFAS, TABLES, TABLE_TOP } from '../scene/layout';
import { forwardOf } from '../scene/nav';

// 2D floor plan (D18). Same coordinates as the 3D room: SVG x = world x, SVG y = world z (entrance at the bottom).
// With onSelect it is interactive: every shape is a keyboard-focusable button that goes to the same destination as the list.
const LABELS: Record<string, string> = { COUNTER: 'Counter', ENTRANCE: 'Entrance', HALL: 'Hall', LOUNGE: 'Lounge', TERRACE: 'Terrace', HOLO_DISH: 'Dish projector', HOLO_MENU: 'Menu projector' };
interface Props {
  player?: { x: number; z: number; yaw: number };
  onSelect?: (destinationId: string) => void;
}

export function MiniMap({ player, onSelect }: Props) {
  const interactive = Boolean(onSelect);
  const act = (id: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `Map: ${LABELS[id] ?? `Table ${id}`}`,
    onClick: () => onSelect?.(id),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(id); } },
    style: { cursor: 'pointer' },
  });
  const f = player ? forwardOf(player.yaw) : null;
  return (
    <svg
      viewBox={`${-ROOM.width / 2 - 0.5} ${-ROOM.depth / 2 - 0.5} ${ROOM.width + 1} ${ROOM.depth + 1}`}
      width="100%"
      style={{ maxWidth: 420 }}
      {...(interactive ? { role: 'group', 'aria-label': 'Floor plan. Select a table, the lounge, the terrace, a projector, the counter or the entrance.' } : { role: 'img', 'aria-label': 'Floor plan: six tables in two rows, the counter at the back wall, the entrance at the front.' })}
    >
      <rect x={-ROOM.width / 2} y={-ROOM.depth / 2} width={ROOM.width} height={ROOM.depth} fill="#1C2028" stroke="#A9B1BD" strokeWidth={0.1} />
      <rect x={COUNTER.x - COUNTER.width / 2} y={COUNTER.z - COUNTER.depth / 2} width={COUNTER.width} height={COUNTER.depth} fill="#8a5a33" {...(interactive ? act('COUNTER') : {})} />
      <rect x={DOOR.x - DOOR.width / 2} y={DOOR.z - 0.15} width={DOOR.width} height={0.3} fill="#E8AE58" {...(interactive ? act('ENTRANCE') : {})} />
      <rect x={BAR_ISLAND.x - BAR_ISLAND.width / 2} y={BAR_ISLAND.z - BAR_ISLAND.depth / 2} width={BAR_ISLAND.width} height={BAR_ISLAND.depth} fill="#6b4a32" />
      {SOFAS.map(f => <rect key={f.id} x={f.x - f.w / 2} y={f.z - f.d / 2} width={f.w} height={f.d} rx={0.15} fill="#3a2a22" />)}
      <circle cx={LOW_TABLE.x} cy={LOW_TABLE.z} r={LOW_TABLE.radius} fill="#20262c" />
      <g {...(interactive ? act('LOUNGE') : {})}><rect x={-13.6} y={-4} width={5.6} height={8.4} rx={0.3} fill="rgba(139,107,255,0.12)" stroke="#8b6bff" strokeWidth={0.06} /></g>
      <circle cx={POOL.x} cy={POOL.z} r={POOL.radius} fill="#0a4a5c" />
      <g {...(interactive ? act('TERRACE') : {})}><rect x={8} y={-4} width={5.6} height={8.4} rx={0.3} fill="rgba(95,240,255,0.1)" stroke="#5ff0ff" strokeWidth={0.06} /></g>
      {MACHINES.map(m => <circle key={m.id} cx={m.x} cy={m.z} r={0.45} fill="#5ff0ff" {...(interactive ? act(m.id) : {})} />)}
      {TABLES.map(t => (
        <g key={t.id} {...(interactive ? act(t.id) : {})}>
          <circle cx={t.x} cy={t.z} r={TABLE_TOP.radius + 0.45} fill="#2b3340" />
          <circle cx={t.x} cy={t.z} r={TABLE_TOP.radius} fill="#8a5a33" />
          <text x={t.x} y={t.z + 0.18} textAnchor="middle" fontSize={0.5} fill="#F6F2EA">{t.id}</text>
        </g>
      ))}
      {player && f && (
        <g data-testid="map-player" data-x={player.x.toFixed(2)} data-z={player.z.toFixed(2)}>
          <line x1={player.x} y1={player.z} x2={player.x + f.x * 0.9} y2={player.z + f.z * 0.9} stroke="#58DCE7" strokeWidth={0.12} />
          <circle cx={player.x} cy={player.z} r={0.28} fill="#58DCE7" />
        </g>
      )}
    </svg>
  );
}
