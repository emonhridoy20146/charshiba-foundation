// Drawn scenes of life on the char. They stand in wherever a photograph has not been uploaded yet,
// and are chosen from the English title: a story about a tubewell gets the tubewell.
const KINDS = [
  ['relief', /relief|storm|cyclone|flood|shelter/i],
  ['winter', /winter|blanket|food|ramadan|parcel/i],
  ['health', /health|medic|doctor|patient|clinic/i],
  ['water', /water|well|latrine|sanit/i],
  ['livelihood', /livelihood|\bnets?\b|fish|goat|livestock|\bcow/i],
  ['education', /school|book|class|educat|student/i]
];
const kindFor = text => KINDS.find(([, re]) => re.test(text || ''))?.[0] || 'river';

// sky top, sky bottom, far bank, water, near bank
const LIGHT = {
  dawn: ['#b9d6d5', '#f6dc9c', '#6fa294', '#86b9b3', '#2c7a4b'],
  noon: ['#a9cfdc', '#e6f0e2', '#7fae98', '#74b0b4', '#3a8a55'],
  gold: ['#f2cf8e', '#f3b548', '#a88a52', '#d9a65a', '#2a6644'],
  storm: ['#3f5c66', '#9db0ab', '#4b6d68', '#5f8487', '#1d4f3a'],
  dusk: ['#12333f', '#5d7f86', '#1f4a50', '#33666d', '#123c33']
};
const TIMES = {
  education: ['dawn', 'noon'], health: ['noon', 'dawn'], water: ['noon', 'gold'], relief: ['storm'],
  livelihood: ['gold', 'dawn'], winter: ['dusk'], river: ['dawn', 'gold', 'noon']
};
const SKIN = '#7b4a30', HAIR = '#1b1a1a', DARK = '#0c3a40', RED = '#c4372a', GOLD = '#f0a81c', PALE = '#fff6dc', WOOD = '#5a3a22';

// A standing figure, feet at x,y. `arm` is an optional path drawn from the shoulder.
const person = (x, y, h, cloth, { long = false, arm = '', cap = '', legs = DARK } = {}) => {
  const k = h / 60;
  return `<g transform="translate(${x} ${y}) scale(${k})">${long ? '' : `<path d="M-5-22V0M5-22V0" stroke="${legs}" stroke-width="6" stroke-linecap="round"/>`}
<path d="${long ? 'M-8-46q8-4 16 0l5 46h-26z' : 'M-8-46q8-4 16 0l3 28h-22z'}" fill="${cloth}"/>${arm ? `<path d="${arm}" stroke="${cloth}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` : ''}
<circle cy="-54" r="6.500" fill="${SKIN}"/><path d="M-7-54a7 7 0 0 1 14 0q-7-5-14 0z" fill="${cap || HAIR}"/></g>`;
};
const palm = (x, y, s, lean = 0) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${DARK}" stroke-linecap="round"><path d="M0 0q-5-50 ${4 + lean}-100" stroke-width="5"/><g stroke-width="3.500" transform="translate(${4 + lean} -100)${lean ? ' rotate(24)' : ''}"><path d="M0 0q-26-18-48-2M0 0q-30-4-44 20M0 0q-12 6-22 34M0 0q8-26 34-30M0 0q26-14 48 4M0 0q28 0 40 26M0 0q10 10 14 36"/></g></g>`;
const boat = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-100-12q100 34 200 0-22 34-58 36h-84q-36-2-58-36z" fill="#14292b"/>`;
const ripples = (y, n, op = .35) => `<g stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="${op}">${Array.from({ length: n }, (_, i) => `<path d="M${(i * 137 + 23) % 370} ${y + ((i * 19) % 46)}h${18 + (i * 11) % 34}"/>`).join('')}</g>`;
const plus = (x, y, r, c) => `<path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke="${c}" stroke-width="${r * .7}"/>`;

const draw = {
  river: c => `${ripples(200, 12)}<path d="M206 214q-6-62 6-116 46 44 44 108-24 12-50 8z" fill="${RED}"/><path d="M206 214q-26-6-34-14 4-48 38-88-6 52-4 102z" fill="#a52b20"/><path d="M210 92v132" stroke="${WOOD}" stroke-width="4"/>${boat(212, 226, .78)}${person(272, 224, 34, PALE)}
<path d="M0 262q90-16 190-5t210-9v52H0z" fill="${c[4]}"/>${palm(58, 268, .95)}${palm(94, 272, .68)}`,

  education: c => `<path d="M0 206q200-12 400 0v94H0z" fill="${c[4]}"/><path d="M96 206h208v-62H96z" fill="#e9dcb8"/><path d="M80 146 104 108h192l24 38z" fill="${RED}"/><path d="M104 108h192l3 5H101z" fill="#8f2a20"/><path d="M96 146h208v8H96z" fill="#bfae83"/>
<g fill="${DARK}"><path d="M184 164h32v42h-32zM116 166h22v18h-22zM150 166h22v18h-22zM228 166h22v18h-22zM262 166h22v18h-22z"/></g><path d="M88 206h224v6H88z" fill="#bfae83"/><path d="M182 212h36l36 88H146z" fill="#d3b57c"/>
<path d="M340 214V104" stroke="${DARK}" stroke-width="3.500"/><path d="M341 106h40v25h-40z" fill="#0b6b4f"/><circle cx="359" cy="118" r="7.500" fill="#d8343c"/>
${person(178, 272, 50, '#e8eef0', { legs: '#2f5f86' })}<path d="M171 236h14v15h-14z" fill="${GOLD}"/>${person(206, 264, 46, '#2f7f8c', { long: true })}${person(236, 278, 52, '#e8eef0', { legs: '#2f5f86', arm: 'M8-42l10 14' })}<path d="M246 250h12v9h-12z" fill="${RED}"/>${palm(44, 232, .9)}`,

  health: c => `${ripples(204, 14)}<path d="M176 212q2-46 46-46t46 46z" fill="#c9a765"/><path d="M190 212q1-36 32-46M222 166q31 10 32 46M222 166v46" stroke="#8d6d38" stroke-width="2.500" fill="none"/>${boat(206, 224, 1.25)}
${person(148, 226, 62, '#ffffff', { arm: 'M8-42l8 14 8-3', legs: DARK })}<path d="M163 196h28v20h-28z" fill="#fff"/><path d="M171 196v-5h12v5" stroke="#fff" stroke-width="3" fill="none"/>${plus(177, 206, 6, '#2c7a4b')}
${person(302, 222, 58, GOLD, { arm: 'M-6-42l-12 8', cap: RED })}<path d="M276 132 326 268" stroke="${WOOD}" stroke-width="4" stroke-linecap="round"/><path d="M84 246q122 22 250 0" stroke="#fff" stroke-width="2.500" opacity=".45" fill="none"/>
<path d="M0 284q200-16 400-3v19H0z" fill="${c[4]}"/>`,

  water: c => `<path d="M0 208q200-12 400 0v92H0z" fill="${c[4]}"/><path d="M40 208V168l42-24 42 24v40z" fill="#d9c38d"/><path d="M28 172 82 138l54 34z" fill="#8d6d38"/><path d="M72 180h20v28H72z" fill="${DARK}"/>
<path d="M130 262h150l24 22H106z" fill="#cfd6cf"/><path d="M106 284h198v7H106z" fill="#a5b0aa"/><g fill="#2f6f7d"><path d="M190 262v-66h18v66z"/><path d="M184 188h30v12h-30z"/><path d="M182 256h34v8h-34z"/></g><path d="M190 208h-22q-7 0-7 9v5" stroke="#2f6f7d" stroke-width="9" fill="none"/><path d="M199 188v-12l52-22" stroke="${DARK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M161 224v22" stroke="#d8f0f2" stroke-width="6" stroke-linecap="round"/><path d="M148 250q-4-5 2-7h22q6 2 2 7 10 6 7 17-4 10-20 10t-20-10q-3-11 7-17z" fill="#b8742f"/>
${person(264, 268, 92, RED, { long: true, arm: 'M-6-42-11-68' })}${person(322, 276, 66, GOLD, { long: true })}<path d="M334 258q8-6 16 0 5 10-2 16h-12q-7-6-2-16z" fill="#b8742f"/>${palm(372, 218, .8)}`,

  relief: c => `<g stroke="#dfe9e6" stroke-width="2" opacity=".5" stroke-linecap="round">${Array.from({ length: 34 }, (_, i) => `<path d="M${(i * 71) % 420} ${(i * 47) % 230}l-9 22"/>`).join('')}</g><path d="M0 218q200-12 400 0v82H0z" fill="${c[4]}"/>
<g fill="#cdd5cc"><path d="M118 118h170v54H118z"/><path d="M108 108h190v12H108zM112 170h182v9H112z"/><path d="M130 178h11v52h-11zM176 178h11v52h-11zM222 178h11v52h-11zM266 178h11v52h-11z"/></g><g fill="#f7d27a"><path d="M132 130h24v22h-24zM170 130h24v22h-24zM208 130h24v22h-24zM246 130h24v22h-24z"/></g><path d="M288 176h14l40 54h-14z" fill="#aab5ad"/>
<path d="M0 238q100-10 200 0t200 0v62H0z" fill="${c[3]}"/>${ripples(246, 9, .3)}${boat(168, 262, .72)}<g fill="#e7d6a8"><path d="M124 256v-15q12-7 24 0v15zM146 256v-19q12-7 24 0v19zM168 256v-15q12-7 24 0v15z"/></g>${person(212, 258, 52, GOLD, { arm: 'M8-42l12 6' })}${person(108, 256, 48, RED)}<path d="M232 206 252 286" stroke="${WOOD}" stroke-width="4" stroke-linecap="round"/>${palm(54, 244, 1, 26)}${palm(362, 240, .85, 26)}`,

  livelihood: c => `${ripples(202, 10)}<g fill="none" stroke="#fff8e6" stroke-width="1.600"><path d="M232 156Q300 92 350 150 372 196 318 222 254 226 232 156z" fill="#fff8e6" fill-opacity=".22" stroke-width="3"/><path d="M232 156Q306 122 350 150M232 156q60 12 124 28M232 156q46 34 106 58M232 156q28 40 60 66M262 132q-6 44 18 82M292 118q0 50 28 102M322 124q8 40 26 72"/></g>
${boat(166, 236, 1)}${person(196, 236, 70, RED, { arm: 'M8-42l22-20' })}${person(112, 234, 54, GOLD, { cap: '#c9a765' })}<path d="M94 168 82 270" stroke="${WOOD}" stroke-width="4" stroke-linecap="round"/>
<path d="M0 274q180-18 400-20v46H0z" fill="${c[4]}"/><g transform="translate(322 270)"><path d="M-20-24h34q8 0 8 8v8h-46v-8q0-8 4-8z" fill="${PALE}"/><path d="M-20-10V6M-12-10V6M10-10V6M18-10V6" stroke="${PALE}" stroke-width="5"/><path d="M14-22 24-38l14 3 3 7-13 4-8 8z" fill="${PALE}"/><path d="M26-37l-4-9M31-37l1-9" stroke="${DARK}" stroke-width="2.500" stroke-linecap="round"/><path d="M-22-22l-7-5" stroke="${PALE}" stroke-width="4" stroke-linecap="round"/></g>`,

  winter: c => `<path d="M0 212q200-12 400 0v88H0z" fill="${c[4]}"/><path d="M52 216v-52h132v52z" fill="#8a6c43"/><path d="M34 170 118 116l84 54z" fill="#3c2c1c"/><path d="M100 176h30v40h-30z" fill="#f7c65a"/><path d="M100 216h30l22 60H78z" fill="#f7c65a" opacity=".16"/>
<g><path d="M172 276q-2-52 22-58 24 6 24 58z" fill="${RED}"/><path d="M182 236q12 12 26 0" stroke="#8f2a20" stroke-width="4" fill="none"/><circle cx="195" cy="212" r="11" fill="${SKIN}"/><path d="M183 214q-1-15 12-15t12 15q-12-9-24 0z" fill="#e9ecea"/></g>
<g><path d="M226 278q-2-46 19-52 21 6 21 52z" fill="#3b7d8a"/><path d="M234 242q11 10 22 0" stroke="#28606b" stroke-width="4" fill="none"/><circle cx="246" cy="220" r="10" fill="${SKIN}"/><path d="M235 222q-1-14 11-14t11 14q-11-8-22 0z" fill="#d7dcd9"/></g>
${person(306, 278, 82, PALE, { arm: 'M-6-42l-14 14' })}<g><path d="M262 238h34v8h-34z" fill="${GOLD}"/><path d="M262 247h34v8h-34z" fill="${RED}"/><path d="M262 256h34v8h-34z" fill="#3b7d8a"/></g>${palm(368, 226, .9)}`
};

function art(text, seed = 0, label = '', time) {
  const kind = kindFor(text), n = Math.abs(Number(seed) || 0);
  const light = time || TIMES[kind][n % TIMES[kind].length], c = LIGHT[light], id = `sky-${light}`;
  const night = light === 'dusk', sx = [96, 300, 130][n % 3];
  return `<svg class="ph" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".66" stop-color="${c[1]}"/></linearGradient></defs>
<path d="M0 0h400v300H0z" fill="url(#${id})"/>${light === 'storm' ? '<g fill="#2f4850" opacity=".55"><ellipse cx="90" cy="34" rx="130" ry="30"/><ellipse cx="290" cy="20" rx="150" ry="34"/></g>' : `<circle cx="${sx}" cy="${night ? 58 : 84}" r="${night ? 17 : 27}" fill="#fff6dc" opacity="${night ? .85 : .9}"/>`}
<path d="M0 184q14-8 26-3 10-9 24-2 20-6 34 1 22-8 40-1 26-5 44 1 18-9 36-1 28-6 50 1 14-9 30-2 24-7 42 1 18-8 34-2 22-6 40 3v20H0z" fill="${c[2]}"/><path d="M0 194h400v106H0z" fill="${c[3]}"/>${draw[kind](c)}</svg>`;
}
module.exports = { art };
