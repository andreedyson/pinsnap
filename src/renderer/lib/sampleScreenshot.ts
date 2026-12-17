import type { ImageDocument } from '@shared/types';

/**
 * Generates a crisp, realistic SaaS UI mockup screenshot locally (zero network)
 * so first-time users can immediately test dropping pins, blurring sensitive data,
 * and copying structured AI prompts.
 */
export function createSampleUiScreenshot(): ImageDocument {
  const width = 1440;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  // App background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Left Sidebar
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 240, height);

  // Brand mark
  roundRect(24, 26, 30, 30, 8);
  ctx.fillStyle = '#6366F1';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Acme Cloud', 66, 47);

  // Nav items
  const navItems = ['Overview', 'Deployments', 'Analytics', 'Team & Access', 'Billing', 'API Keys'];
  navItems.forEach((label, idx) => {
    const y = 96 + idx * 44;
    if (idx === 0) {
      roundRect(14, y - 10, 212, 36, 8);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
    } else {
      ctx.fillStyle = '#94A3B8';
    }
    ctx.font = idx === 0 ? '600 14px -apple-system, sans-serif' : '500 14px -apple-system, sans-serif';
    ctx.fillText(label, 30, y + 13);
  });

  // Bottom sidebar user card (great target for Blur tool!)
  roundRect(16, height - 86, 208, 66, 10);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(44, height - 53, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#F43F5E';
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 13px -apple-system, sans-serif';
  ctx.fillText('Andre Pratama', 70, height - 56);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 11px -apple-system, sans-serif';
  ctx.fillText('andre@acme-corp.io', 70, height - 38);

  // Top Header Bar
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(240, 0, width - 240, 68);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(240, 68, width - 240, 1);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px -apple-system, sans-serif';
  ctx.fillText('Workspace Overview', 276, 42);

  // Search box
  roundRect(960, 16, 240, 36, 8);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.font = '400 13px -apple-system, sans-serif';
  ctx.fillText('Search deployments…', 978, 39);

  // Primary CTA button (intentionally slightly cramped to give a realistic UI tweak example)
  roundRect(1220, 16, 180, 36, 8);
  ctx.fillStyle = '#6366F1';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 13px -apple-system, sans-serif';
  ctx.fillText('+ New Deployment', 1252, 39);

  // KPI Cards Row
  const kpis = [
    { label: 'Active Requests', value: '148,920', delta: '+14.2%', color: '#10B981' },
    { label: 'P95 Latency', value: '84 ms', delta: '-11.5%', color: '#10B981' },
    { label: 'Error Rate', value: '0.42%', delta: '+0.18%', color: '#F43F5E' },
    { label: 'Monthly Spend', value: '$1,240', delta: 'On track', color: '#6366F1' },
  ];

  kpis.forEach((kpi, i) => {
    const x = 276 + i * 284;
    const y = 96;
    roundRect(x, y, 264, 118, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px -apple-system, sans-serif';
    ctx.fillText(kpi.label, x + 20, y + 32);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px -apple-system, sans-serif';
    ctx.fillText(kpi.value, x + 20, y + 74);

    ctx.fillStyle = kpi.color;
    ctx.font = '600 12px -apple-system, sans-serif';
    ctx.fillText(kpi.delta, x + 20, y + 100);
  });

  // Traffic Chart Card
  roundRect(276, 240, 740, 320, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 16px -apple-system, sans-serif';
  ctx.fillText('Edge Requests (Last 14 Days)', 300, 276);

  const bars = [42, 58, 51, 74, 68, 86, 95, 79, 88, 92, 110, 102, 126, 134];
  bars.forEach((val, idx) => {
    const bx = 304 + idx * 49;
    const bh = val * 1.45;
    const by = 520 - bh;
    roundRect(bx, by, 30, bh, 6);
    ctx.fillStyle = idx >= 12 ? '#6366F1' : '#CBD5E1';
    ctx.fill();
  });

  // Right Side API Key Card (great target for Blur redaction!)
  roundRect(1040, 240, 360, 320, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 16px -apple-system, sans-serif';
  ctx.fillText('Production Webhook', 1064, 276);

  ctx.fillStyle = '#64748B';
  ctx.font = '400 13px -apple-system, sans-serif';
  ctx.fillText('Secret signing key (blur before sharing)', 1064, 302);

  roundRect(1064, 320, 312, 42, 8);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('sk_live_94f8a2c7e1b04d829f1a', 1078, 346);

  roundRect(1064, 384, 312, 148, 10);
  ctx.fillStyle = '#FEF2F2';
  ctx.fill();
  ctx.fillStyle = '#991B1B';
  ctx.font = '600 13px -apple-system, sans-serif';
  ctx.fillText('2 failed deliveries in us-east-1', 1082, 414);
  ctx.fillStyle = '#B91C1C';
  ctx.font = '400 12px -apple-system, sans-serif';
  ctx.fillText('Endpoint returned 502 Bad Gateway', 1082, 438);
  ctx.fillText('Last retry: 4 minutes ago', 1082, 458);

  // Recent Deployments Table
  roundRect(276, 586, 1124, 282, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 16px -apple-system, sans-serif';
  ctx.fillText('Recent Deployments', 300, 622);

  const rows = [
    ['web-prod-v4.12', 'main · 9f2a4c1', 'Ready', '2m ago', '#10B981'],
    ['api-gateway-v2.8', 'feat/rate-limit · 3c8e91a', 'Building', '6m ago', '#F59E0B'],
    ['billing-worker', 'fix/webhooks · 7d1b04e', 'Failed', '19m ago', '#F43F5E'],
    ['docs-portal', 'main · 1a4c88b', 'Ready', '1h ago', '#10B981'],
  ];

  rows.forEach((row, i) => {
    const ry = 656 + i * 50;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(276, ry - 18, 1124, 1);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 14px -apple-system, sans-serif';
    ctx.fillText(row[0], 300, ry + 10);

    ctx.fillStyle = '#64748B';
    ctx.font = '400 13px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(row[1], 560, ry + 10);

    roundRect(960, ry - 7, 86, 26, 999);
    ctx.fillStyle = `${row[4]}1E`;
    ctx.fill();
    ctx.fillStyle = row[4];
    ctx.font = '600 12px -apple-system, sans-serif';
    ctx.fillText(row[2], 980, ry + 10);

    ctx.fillStyle = '#64748B';
    ctx.font = '400 13px -apple-system, sans-serif';
    ctx.fillText(row[3], 1300, ry + 10);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    sourceLabel: 'Sample SaaS Dashboard',
  };
}
