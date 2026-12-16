// A small metric card: its name bold in the Card header — the same typography as every other card
// (owner 2026-12-16) — then the number and a line under it. Not a story file: stories import it.
import type { ReactNode } from 'react';
import { Card } from '@helixds/react';

export function StatCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card header={label}>
      <div style={{ display: 'grid', gap: 'var(--helix-spacing-2xs)', justifyItems: 'start' }}>
        {children}
      </div>
    </Card>
  );
}
