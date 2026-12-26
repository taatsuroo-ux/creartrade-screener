// The three people and where you meet them. Drawn here, so nothing loads from outside.
{
const eyes = (x1, x2, y, c = '#22202b') => `<g class="ey"><ellipse cx="${x1}" cy="${y}" rx="4.6" ry="5.6" fill="${c}"/><ellipse cx="${x2}" cy="${y}" rx="4.6" ry="5.6" fill="${c}"/><circle cx="${x1 + 1.6}" cy="${y - 2}" r="1.5" fill="#fff"/><circle cx="${x2 + 1.6}" cy="${y - 2}" r="1.5" fill="#fff"/></g>`;
const mouth = (x, y, w, lip) => `<g class="mo" style="transform-origin:${x}px ${y}px"><path d="M${x - w} ${y}Q${x} ${y + w * 1.25} ${x + w} ${y}Q${x} ${y + w * .28} ${x - w} ${y}Z" fill="${lip}"/><path d="M${x - w * .72} ${y + 1.6}Q${x} ${y + w * .5} ${x + w * .72} ${y + 1.6}Q${x} ${y + 2.6} ${x - w * .72} ${y + 1.6}Z" fill="#fff"/></g>`;
// tile: the ground, repeated and mirrored to both sides so that a wide screen has no edge.
const wrap = (label, sky, tile, near, body) => `<svg class="art" viewBox="0 0 360 300" role="img" aria-label="${label}">${sky}${['scale(-1 1)', 'translate(-720 0)', 'translate(720 0) scale(-1 1)', 'translate(720 0)', ''].map(t => `<g${t ? ` transform="${t}"` : ''}>${tile}</g>`).join('')}${near}<g class="hd">${body}</g></svg>`;

const maya = () => wrap('朝、犬の散歩中のMaya',
`<circle cx="286" cy="78" r="50" fill="var(--sun)"/>`,
`<path d="M0 196L38 160 78 194 78 176 104 176 104 200 142 166 186 202 230 168 262 194 262 180 286 180 286 206 322 172 360 204V300H0Z" fill="var(--far)"/>
<path d="M0 238C50 214 92 226 132 236S230 252 360 226V300H0Z" fill="var(--near)"/>
<g fill="var(--win)"><rect x="30" y="180" width="13" height="16" rx="2"/><rect x="134" y="186" width="13" height="16" rx="2"/><rect x="313" y="190" width="13" height="16" rx="2"/></g>`,
`<path d="M58 300V232M58 252L44 236M58 246L72 228" stroke="#8a4f33" stroke-width="7" stroke-linecap="round" fill="none"/>
<g fill="#f0806a"><circle cx="42" cy="222" r="21"/><circle cx="72" cy="212" r="25"/><circle cx="56" cy="194" r="21"/></g><g fill="#fff" opacity=".28"><circle cx="66" cy="196" r="9"/><circle cx="36" cy="214" r="7"/></g>`,
`<path d="M126 134C108 116 112 76 142 66 152 38 208 36 220 64 252 74 256 118 238 136 250 160 234 184 214 182H146C126 184 112 158 126 134Z" fill="#2e1c1a"/>
<path d="M88 300C90 236 122 212 160 206H202C240 212 272 236 274 300Z" fill="#14767a"/>
<path d="M206 206C240 212 272 236 274 300H232C234 262 224 226 206 206Z" fill="#0e5a60"/>
<path d="M156 206L181 246 206 206 196 196H166Z" fill="#fff3df"/><path d="M181 246V300" stroke="#0b4a50" stroke-width="3"/>
<path d="M164 176H198V208Q181 226 164 208Z" fill="#a9683f"/>
<path d="M140 122C138 82 224 82 222 122 222 166 206 190 181 190S140 166 140 122Z" fill="#c98556"/>
<path d="M200 92C216 98 222 108 222 122 222 166 206 190 181 190 204 178 212 140 200 92Z" fill="#b67446"/>
<path d="M134 124C134 88 160 76 186 78 214 78 230 98 228 126 218 118 212 104 208 98 190 108 158 108 148 102 144 110 140 118 134 124Z" fill="#2e1c1a"/>
<g fill="#2e1c1a"><circle cx="132" cy="96" r="18"/><circle cx="230" cy="98" r="18"/><circle cx="152" cy="68" r="19"/><circle cx="184" cy="58" r="21"/><circle cx="214" cy="70" r="18"/><circle cx="128" cy="150" r="16"/><circle cx="234" cy="152" r="16"/></g>
<path d="M156 116Q164 111 172 116M192 116Q200 111 208 116" stroke="#2e1c1a" stroke-width="3.4" stroke-linecap="round" fill="none"/>
${eyes(165, 199, 131)}<path d="M181 134Q176 149 184 150" stroke="#99592f" stroke-width="3" stroke-linecap="round" fill="none"/>
<circle cx="154" cy="152" r="8" fill="#e2715a" opacity=".45"/><circle cx="208" cy="152" r="8" fill="#e2715a" opacity=".45"/>${mouth(181, 160, 16, '#8d2b2b')}
<circle cx="139" cy="164" r="5" fill="#ffd45e"/><circle cx="223" cy="164" r="5" fill="#ffd45e"/>
<path d="M284 300C276 262 288 240 312 240S350 262 344 300Z" fill="#fffaf2"/><path d="M286 246C282 222 296 210 314 210S346 222 342 248 328 270 314 270 290 266 286 246Z" fill="#fffaf2"/>
<path d="M290 220C276 214 270 232 276 250 286 248 292 234 296 222ZM338 220C352 214 358 232 352 250 342 248 336 234 332 222Z" fill="#b5703d"/>
<circle cx="304" cy="236" r="3.6" fill="#22202b"/><circle cx="325" cy="236" r="3.6" fill="#22202b"/><ellipse cx="314.500" cy="247" rx="5.500" ry="4" fill="#22202b"/><path d="M314.500 251V256M307 257Q314 263 322 257" stroke="#22202b" stroke-width="2.400" stroke-linecap="round" fill="none"/>
<path d="M294 276Q314 288 336 276" stroke="#d4371e" stroke-width="7" fill="none"/><path d="M296 280C278 262 262 268 250 284" stroke="#d4371e" stroke-width="4" fill="none"/>`);

const leo = () => wrap('昼休みのLeo',
`<g fill="var(--sun)"><path d="M20 76C20 60 40 56 48 64 54 44 86 46 90 64 106 60 112 78 100 84H30C24 84 20 82 20 76Z"/><path d="M262 50C262 38 276 34 284 40 290 26 314 28 318 42 330 40 336 54 326 58H270C264 58 262 55 262 50Z"/></g>`,
`<path d="M0 214V150H44V126H92V168H118V214ZM244 214V140H292V112H340V152H360V214Z" fill="var(--far)"/>
<g fill="var(--win)"><rect x="54" y="138" width="10" height="12"/><rect x="72" y="138" width="10" height="12"/><rect x="54" y="160" width="10" height="12"/><rect x="72" y="160" width="10" height="12"/><rect x="302" y="124" width="10" height="12"/><rect x="320" y="124" width="10" height="12"/><rect x="302" y="146" width="10" height="12"/><rect x="320" y="146" width="10" height="12"/><rect x="258" y="154" width="10" height="12"/><rect x="276" y="154" width="10" height="12"/></g>
<path d="M0 222C22 196 48 204 58 212 74 192 108 200 116 222 170 212 214 214 250 222 262 198 296 200 306 214 322 200 350 204 360 222V300H0Z" fill="var(--near)"/>`, '',
`<path d="M84 300C86 240 116 214 158 206H204C246 214 276 240 278 300Z" fill="#f4b63a"/><path d="M208 206C246 214 276 240 278 300H236C240 264 228 228 208 206Z" fill="#d9952a"/>
<path d="M154 204L181 232 208 204 200 196H162Z" fill="#fff"/><path d="M160 208L181 268 202 208" stroke="#d4371e" stroke-width="5" fill="none"/><rect x="168" y="264" width="26" height="34" rx="4" fill="#fff"/><rect x="174" y="271" width="14" height="12" rx="2" fill="#62c3f5"/><path d="M174 289H188" stroke="#9aa3b2" stroke-width="3"/>
<path d="M164 172H198V206Q181 224 164 206Z" fill="#d99b71"/>
<ellipse cx="138" cy="134" rx="8" ry="12" fill="#e3a77e"/><ellipse cx="224" cy="134" rx="8" ry="12" fill="#cf8f65"/>
<path d="M140 118C140 78 222 78 222 118 224 164 208 190 181 190S138 164 140 118Z" fill="#f0bf98"/>
<path d="M202 90C216 96 222 106 222 118 224 164 208 190 181 190 206 178 214 138 202 90Z" fill="#e2a97f"/>
<path d="M139 136C146 150 152 148 160 150 172 144 190 144 202 150 210 148 216 150 223 136 224 172 206 196 181 196S138 172 139 136Z" fill="#7b3d20"/>
<path d="M134 118C128 84 148 62 178 62 190 52 232 66 228 118 222 112 218 102 214 96 196 100 178 96 166 88 158 98 146 100 144 106 142 112 138 114 134 118Z" fill="#7b3d20"/><path d="M190 60C220 62 232 84 228 118 222 112 218 102 214 96 214 82 206 68 190 60Z" fill="#61301a"/>
${eyes(164, 199, 126)}<g fill="none" stroke="#22304a" stroke-width="3.600"><rect x="149" y="113" width="29" height="26" rx="11"/><rect x="185" y="113" width="29" height="26" rx="11"/><path d="M178 123Q181.500 120 185 123M149 122L139 119M214 122L223 119"/></g>
<path d="M181 130Q175 144 183 146" stroke="#c2865c" stroke-width="3" stroke-linecap="round" fill="none"/>${mouth(181, 160, 14, '#5e1f1c')}
<path d="M266 300V252H312V300Z" fill="#fff"/><path d="M262 242H316V254H262Z" fill="#22304a"/><rect x="266" y="266" width="46" height="18" fill="#d4371e"/><path d="M248 300C246 280 256 270 268 272V292Z" fill="#f0bf98"/>
<path d="M282 234C276 224 288 220 282 208M298 234C292 224 304 220 298 208" stroke="#fff" stroke-width="3.500" stroke-linecap="round" fill="none" opacity=".8"/>`);

const grace = () => wrap('夜、家に招いてくれたGrace',
`<rect x="18" y="38" width="96" height="112" rx="6" fill="var(--far)"/><circle cx="84" cy="70" r="15" fill="var(--sun)"/><path d="M18 150V122H34V108H52V128H66V114H84V132H98V120H114V150Z" fill="var(--near)"/><g fill="var(--win)"><rect x="39" y="116" width="5" height="6"/><rect x="71" y="121" width="5" height="6"/><rect x="24" y="130" width="5" height="6"/><rect x="103" y="128" width="5" height="6"/><rect x="88" y="138" width="5" height="6"/></g><path d="M66 38V150M18 96H114" stroke="var(--field)" stroke-width="5"/>
<path d="M286 -80V44" stroke="#17163f" stroke-width="4"/><path d="M286 74L182 300H390Z" fill="var(--win)" opacity=".16"/><path d="M252 78C252 54 266 42 286 42S320 54 320 78Z" fill="#ef6f58"/><ellipse cx="286" cy="78" rx="34" ry="7" fill="var(--win)"/>`, '', '',
`<path d="M132 176C116 150 118 64 180 60 244 62 248 150 232 178 220 188 144 188 132 176Z" fill="#c9cbd9"/>
<path d="M88 300C90 238 120 214 160 206H204C244 214 272 238 274 300Z" fill="#ef6f58"/><path d="M208 206C244 214 272 238 274 300H234C236 264 226 228 208 206Z" fill="#cf5342"/>
<path d="M156 206C160 236 170 262 181 300 192 262 202 236 206 206L196 198H166Z" fill="#fdf1e4"/>
<path d="M165 172H198V206Q181 224 165 206Z" fill="#d59a78"/>
<path d="M142 122C142 82 220 82 220 122 220 164 206 190 181 190S142 164 142 122Z" fill="#f2c4a4"/><path d="M202 94C214 100 220 110 220 122 220 164 206 190 181 190 204 178 212 140 202 94Z" fill="#e3ad8b"/>
<path d="M134 168C126 130 128 76 182 72 238 76 238 132 229 168 220 160 218 134 214 112 198 112 176 104 168 92 162 104 150 110 148 116 146 138 142 160 134 168Z" fill="#e4e5ee"/><path d="M196 74C238 80 238 132 229 168 220 160 218 134 214 112 216 98 210 84 196 74Z" fill="#c9cbd9"/>
<path d="M156 121Q164 116 172 121M192 121Q200 116 208 121" stroke="#a9a3b4" stroke-width="3.400" stroke-linecap="round" fill="none"/>
${eyes(165, 199, 134)}<path d="M181 138Q176 151 184 152" stroke="#c78a68" stroke-width="3" stroke-linecap="round" fill="none"/>
<circle cx="154" cy="154" r="8" fill="#ef6f58" opacity=".4"/><circle cx="208" cy="154" r="8" fill="#ef6f58" opacity=".4"/>${mouth(181, 163, 15, '#8f2a34')}
<path d="M141 164V176M221 164V176" stroke="#ffd98a" stroke-width="3"/><circle cx="141" cy="179" r="5" fill="#62c3f5"/><circle cx="221" cy="179" r="5" fill="#62c3f5"/>
<path d="M28 262H112C110 288 96 300 70 300S30 288 28 262Z" fill="#fff"/><ellipse cx="70" cy="262" rx="42" ry="9" fill="#ffd98a"/><path d="M44 262C54 256 62 268 72 262S90 258 98 263" stroke="#ef6f58" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M56 246C50 236 62 230 56 218M80 246C74 236 86 230 80 218" stroke="#fff" stroke-width="3.500" stroke-linecap="round" fill="none" opacity=".6"/>`);

window.PEOPLE = [
 {id:'maya', name:'Maya', when:'朝', cls:'am', draw:maya, ja:'近所のMaya。犬の散歩でよく会います。', en:'Maya, a cheerful neighbor in her thirties walking her dog in the morning. Warm, curious, uses simple words.', lang:['en-US'], sex:'f', claude:'airy', bye:['It was so nice talking with you. Have a great day!','話せてよかった。いい一日を！']},
 {id:'leo', name:'Leo', when:'昼', cls:'noon', draw:leo, ja:'同僚のLeo。昼休みに話しかけてきます。', en:'Leo, a relaxed coworker in his forties on his lunch break. Friendly, a little playful, asks practical questions.', lang:['en-GB','en-AU','en-US'], sex:'m', claude:'rounded', bye:['Good talking to you. I should get back to work. See you!','話せてよかったよ。そろそろ仕事に戻るね。またね！']},
 {id:'grace', name:'Grace', when:'夜', cls:'pm', draw:grace, ja:'友だちのGrace。夕飯に招いてくれました。', en:'Grace, an older friend in her sixties hosting a simple dinner in the evening. Gentle, a good listener, asks slightly deeper questions.', lang:['en-AU','en-IE','en-GB','en-US'], sex:'f', claude:'buttery', bye:['Thank you for telling me all that. Come again soon!','いろいろ話してくれてありがとう。またすぐ来てね！']}
];
}
