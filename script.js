// Initialize Telegram Web App (Mini App)
const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
    tg.expand();
    if (tg.setHeaderColor) tg.setHeaderColor('#0d0d0d');
    if (tg.setBackgroundColor) tg.setBackgroundColor('#0d0d0d');
}

document.getElementById('year').textContent = new Date().getFullYear();

let allProjects = [];

// Detect category from caption hashtags (e.g., #web, #logo, #poster, #branding, #social)
function detectCategory(caption) {
    const text = caption.toLowerCase();
    if (text.includes('#web')) return 'web';
    if (text.includes('#logo')) return 'logo';
    if (text.includes('#poster') || text.includes('#flyer')) return 'poster';
    if (text.includes('#brand')) return 'branding';
    if (text.includes('#social')) return 'social';
    return 'design';
}

// Clean hashtags from displayed title
function cleanTitle(caption) {
    return caption.replace(/#(web|logo|poster|flyer|branding|brand|social)/gi, '').trim() || 'Creative Project';
}

// Fetch projects from Backend API
async function loadProjects() {
    const grid = document.getElementById('portfolio-grid');
    try {
        const res = await fetch('/api/projects');
        allProjects = await res.json();
        renderProjects('all');
    } catch (err) {
        grid.innerHTML = '<div class="empty-msg">Unable to load portfolio items right now.</div>';
    }
}

// Render filtered projects
function renderProjects(category) {
    const grid = document.getElementById('portfolio-grid');

    const filtered = category === 'all'
        ? allProjects
        : allProjects.filter(p => detectCategory(p.caption) === category);

    if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-msg">No projects in this category yet. Send a photo to the Telegram bot to publish!</div>';
        return;
    }

    grid.innerHTML = filtered.map(project => {
        const cat = detectCategory(project.caption);
        const title = cleanTitle(project.caption);
        const label = cat === 'web' ? 'Web Development' : cat;
        return `
            <div class="portfolio-card">
                <div class="portfolio-img-wrap" onclick="openLightbox('${project.image}', '${title.replace(/'/g, "\\'")}')">
                    <img src="${project.image}" alt="${title}" loading="lazy">
                </div>
                <div class="portfolio-info">
                    <span class="portfolio-tag">${label}</span>
                    <h3>${title}</h3>
                    <button class="order-btn" onclick="orderSimilar('${title.replace(/'/g, "\\'")}')">Order Similar Project</button>
                </div>
            </div>
        `;
    }).join('');
}

// Category filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderProjects(btn.dataset.category);
    });
});

// Lightbox functions
function openLightbox(imgSrc, caption) {
    const lightbox = document.getElementById('lightbox');
    document.getElementById('lightbox-img').src = imgSrc;
    document.getElementById('lightbox-caption').textContent = caption;
    lightbox.style.display = 'flex';
}

function closeLightbox() {
    document.getElementById('lightbox').style.display = 'none';
}

// Scroll to contact form and pre-fill message when clicking "Order Similar Project"
function orderSimilar(title) {
    const msgInput = document.getElementById('client-message');
    msgInput.value = `Hello Besufikad! I would like to order a project similar to "${title}".`;
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
    msgInput.focus();
}

// Handle Contact Form Submission (Sends directly to your Telegram Bot)
document.getElementById('contact-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = document.getElementById('submit-btn');
    const statusEl = document.getElementById('form-status');
    const name = document.getElementById('client-name').value.trim();
    const contactInfo = document.getElementById('client-contact').value.trim();
    const message = document.getElementById('client-message').value.trim();

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    statusEl.textContent = '';

    try {
        const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, contactInfo, message })
        });
        const data = await res.json();

        if (data.success) {
            statusEl.style.color = '#4caf50';
            statusEl.textContent = '✅ Message sent! Besufikad received it on Telegram.';
            document.getElementById('contact-form').reset();
        } else {
            throw new Error();
        }
    } catch (err) {
        statusEl.style.color = '#ff4d4d';
        statusEl.textContent = '❌ Could not send message. Please try again or use Telegram directly.';
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send via Telegram Bot 🚀';
    }
});

loadProjects();

function toggleMobileMenu() {
    const btn = document.getElementById('menuToggle');
    const menu =document.querySelector('.site-header nav');
    if (!menu) return;
    
    const isOpen = menu.classList.toggle('mobile-open');
    if (btn) {
        btn.textContent = isOpen ? '\u2715' : '\u2630';
    }
}