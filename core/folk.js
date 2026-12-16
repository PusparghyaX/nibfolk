const art=[
'<path fill="#ff724a" d="M18 82Q10 58 26 36L24 13Q39 13 50 26Q64 22 75 26L95 12L92 39Q110 66 97 84Q86 100 43 96Q24 95 18 82Z"/><rect x="27" y="40" width="65" height="28" rx="14" fill="#242320"/><path d="M51 76q7 6 13 0"/><path fill="white" d="M81 68l16-6 16 6q1 21-16 29-17-8-16-29Z"/><path d="M90 77l5 5 10-11"/>',
'<path fill="#90ca63" d="M10 80Q10 59 26 52Q20 31 43 30Q53 3 75 24Q104 17 99 46Q119 58 106 82Q95 101 32 95Q14 94 10 80Z"/><path fill="#232320" d="M40 64q18 4 38-1Q62 96 40 64Z"/><path fill="white" d="M45 68l28-4 12 30-30 4Z"/><path d="M55 76l14-2m-11 9 14-2"/>',
'<path fill="#ffd251" d="M22 82Q10 69 20 42Q26 18 57 20Q90 16 99 47L100 78Q98 96 78 95H33Q24 94 22 82Z"/><path d="M22 38Q51 22 95 36L98 25Q57 11 21 26Z" fill="#fff7da"/><path d="M35 23v7m12-9v5m12-6v8m12-6v5m11-4v7M51 65q7 6 14 0"/><rect x="13" y="75" width="95" height="18" rx="5" fill="white"/><path d="M25 76v8m11-8v4m12-4v8m12-8v4m12-4v8m12-8v4m12-4v8"/>'
,'<path fill="#47c7ba" d="M14 67Q6 39 32 28L43 13 54 24 71 13 76 27Q103 40 91 68C129 51 118 103 91 94L75 88 73 97H59L57 88H39L31 97H17L24 83Z"/><path d="M97 80q10 6 10-4t-14-4M42 72q14 11 27-2"/><path fill="#fff" d="M18 63L4 52v22Z"/>'
, '<path fill="#72b8ef" d="M18 84Q10 61 24 39Q33 22 52 23L60 10L68 23Q91 24 100 44Q110 68 97 86Q86 99 58 97Q27 99 18 84Z"/><path fill="#fff" d="M30 64h59v34H30Z"/><path d="M41 74h26m-26 10h18m18-10 5 5 10-13"/><path fill="#ffd251" d="M19 53 7 61l12 8Z"/><path d="M51 55q7 6 14 0"/>'
]
export function draw(i){
return `<svg viewBox="0 0 120 112" aria-hidden="true"><ellipse cx="60" cy="98" rx="44" ry="6" opacity=".14"/><g stroke="#232320" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="none">${art[i]}<g class="eyes" fill="white"><ellipse cx="47" cy="51" rx="10" ry="12"/><ellipse cx="69" cy="51" rx="10" ry="12"/><path stroke-width="8" d="M50 50v4m22-4v4"/></g></g></svg>`
}
