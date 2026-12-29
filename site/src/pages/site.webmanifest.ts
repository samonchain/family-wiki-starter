// What a phone reads when the site is put on its home screen: the name from family.json and the icons in public/.
import { SHORT_NAME, TITLE } from '../lib/family';

const icon = (size: number) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any maskable' });
export const GET = () => new Response(JSON.stringify({
  name: TITLE, short_name: SHORT_NAME, start_url: '/', display: 'browser',
  background_color: '#f3ecdd', theme_color: '#f3ecdd', icons: [icon(192), icon(512)],
}, null, 2), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
