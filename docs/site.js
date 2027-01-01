'use strict';

const menu = document.querySelector('.menu');
const nav = document.querySelector('nav');
menu.hidden = false;
function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => {
    const show = !nav.classList.contains('open');
    setMenu(show);
    if (show) nav.querySelector('a').focus();
});
document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menu.focus();
    }
});

const gallery = document.querySelector('.switch');
const preview = document.querySelector('.frame a');
const image = preview.querySelector('img');
const descriptions = {
    home: image.alt,
    custom: 'Choose from seven profiles, attach a resume and add shared instructions in Customize AI.',
    resume: 'Review resume text from a PDF, DOCX or TXT file and enable it for the selected profile.',
    settings: 'Settings for audio capture, screenshot quality and speech language.',
};

function selectButton(group, button) {
    for (const item of group.querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === button));
}

for (const button of gallery.querySelectorAll('button')) {
    button.addEventListener('click', () => {
        const name = button.dataset.image;
        selectButton(gallery, button);
        image.alt = descriptions[name];
        preview.setAttribute('aria-label', 'View full-size ' + button.textContent + ' preview');
        preview.href = image.src = name + '.png';
    });
}
gallery.hidden = false;

const examples = document.querySelector('.choices');
for (const button of examples.querySelectorAll('button')) {
    button.addEventListener('click', () => {
        selectButton(examples, button);
        for (const article of document.querySelectorAll('.examples article')) {
            article.hidden = article.id !== button.getAttribute('aria-controls');
        }
    });
}

const verification = document.getElementById('verify');
function openVerification() {
    if (location.hash === '#verify') verification.open = true;
}
openVerification();
window.addEventListener('hashchange', openVerification);
document.querySelector('a[href="#verify"]').addEventListener('click', () => { verification.open = true; });

const copy = document.querySelector('.hash button');
if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
        const digest = document.querySelector('.hash code');
        const message = copy.querySelector('span');
        try {
            await navigator.clipboard.writeText(digest.textContent);
            message.textContent = 'Copied';
        } catch {
            window.getSelection().selectAllChildren(digest);
            message.textContent = 'Copy manually';
        }
    });
}

// Draw static filaments around the app preview. Only layout changes require a redraw.
const canvas = document.querySelector('.sky canvas');
function drawWaves() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const origin = preview.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (!width || !height) return;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    let seed = 815;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < width * height / 2400; i++) {
        const x = random() * width;
        const y = random() * height;
        const opacity = Math.abs(x / width - .5) * (.16 + random() * .94);
        ctx.fillStyle = 'rgba(175,195,255,' + opacity + ')';
        ctx.beginPath();
        ctx.arc(x, y, random() * .95 + .2, 0, Math.PI * 2);
        ctx.fill();
    }

    const compact = width < 860;
    const reach = width * (compact ? .46 : .42);
    const amplitude = Math.min(width / 1380, 1.24);
    ctx.globalCompositeOperation = 'lighter';
    for (const right of [false, true]) {
        ctx.save();
        ctx.translate(right ? width : 0, origin - 18);
        ctx.scale((right ? -1 : 1) * reach / 600, amplitude);
        const glow = ctx.createRadialGradient(92, -10, 0, 92, -10, 315);
        glow.addColorStop(0, right ? '#057cde44' : '#6d36ef50');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(0, -330, 430, 670);
        const gradient = ctx.createLinearGradient(0, 0, 590, 0);
        gradient.addColorStop(0, right ? '#56fde0' : '#9c71ff');
        gradient.addColorStop(.34, right ? '#1792ff' : '#593cff');
        gradient.addColorStop(.82, '#374bff55');
        gradient.addColorStop(1, 'transparent');
        ctx.strokeStyle = gradient;
        const drift = right ? -30 : 0;
        for (let i = 0; i < 94; i++) {
            const t = i / 93;
            const bend = Math.sin(t * Math.PI);
            ctx.globalAlpha = (compact ? .68 : 1) * (.11 + .35 * (1 - bend) ** 3);
            ctx.lineWidth = .85 + t * .45;
            ctx.beginPath();
            ctx.moveTo(-60, drift + 144 - t * 244);
            ctx.bezierCurveTo(120, drift - 458 + 494 * t, 176 + 115 * bend, 320 - 436 * t, 370, 87 + 80 * bend);
            ctx.bezierCurveTo(432, 42 + 50 * t, 500, -10 + 45 * t, 605, 100);
            ctx.stroke();
        }
        for (let i = 0; i < 34; i++) {
            const t = i / 33;
            ctx.beginPath();
            ctx.globalAlpha = .12;
            ctx.lineWidth = .75;
            ctx.moveTo(-35, 124 - t * 180);
            ctx.bezierCurveTo(100, 56 - t * 280, 212, -320 + t * 408, 460, 228);
            ctx.stroke();
        }
        ctx.restore();
    }
}
if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(drawWaves);
    observer.observe(canvas);
    observer.observe(document.querySelector('.intro'));
} else {
    drawWaves();
}
