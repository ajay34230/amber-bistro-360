import { COUNTER, DOOR, ROOM, TABLES, TABLE_TOP } from '../scene/layout';
import { forwardOf } from '../scene/nav';

// 2D floor plan (D18). Same coordinates as the 3D room: SVG x = world x, SVG y = world z (entrance at the bottom).
// With onSelect it is interactive: every shape is a keyboard-focusable button that goes to the same destination as the list.
interface Props {
  player?: { x: number; z: number; yaw: number };
  onSelect?: (destinationId: string) => void;
}

export function MiniMap({ player, onSelect }: Props) {
  const interactive = Boolean(onSelect);
  const act = (id: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `Map: ${id === 'COUNTER' ? 'Counter' : id === 'ENTRANCE' ? 'Entrance' : `Table ${id}`}`,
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
      {...(interactive ? { role: 'group', 'aria-label': 'Floor plan. Select a table, the counter or the entrance.' } : { role: 'img', 'aria-label': 'Floor plan: six tables in two rows, the counter at the back wall, the entrance at the front.' })}
    >
      <rect x={-ROOM.width / 2} y={-ROOM.depth / 2} width={ROOM.width} height={ROOM.depth} fill="#1C2028" stroke="#A9B1BD" strokeWidth={0.1} />
      <rect x={COUNTER.x - COUNTER.width / 2} y={COUNTER.z - COUNTER.depth / 2} width={COUNTER.width} height={COUNTER.depth} fill="#8a5a33" {...(interactive ? act('COUNTER') : {})} />
      <rect x={DOOR.x - DOOR.width / 2} y={DOOR.z - 0.15} width={DOOR.width} height={0.3} fill="#E8AE58" {...(interactive ? act('ENTRANCE') : {})} />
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
