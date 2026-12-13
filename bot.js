require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
const PORT = process.env.PORT || 3000;
const token = process.env.BOT_TOKEN;
const ADMIN_ID = process.env.ADMIN_ID;
const WEB_APP_URL = process.env.WEB_APP_URL || '';

const bot = new TelegramBot(token, { polling: true });

// Ensure uploads directory, projects.json, and users.json exist
const uploadsDir = path.join(__dirname, 'public', 'uploads');
const projectsFile = path.join(__dirname, 'projects.json');
const usersFile = path.join(__dirname, 'users.json');

if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(projectsFile)) fs.writeFileSync(projectsFile, '[]');
if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, '[]');

// Track unique visitors/clients
function trackUser(chatId) {
    if (chatId.toString() === ADMIN_ID) return;
    try {
        const users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
        if (!users.includes(chatId)) {
            users.push(chatId);
            fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
        }
    } catch (e) {}
}

// Middleware to parse JSON from contact form & serve static files
app.use(express.json());
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));  
});

app.get('/mini-app', (req, res) => {
  res.sendFile(path.join(__dirname, 'mini-app.html'));
});

// API Endpoint 1: Website fetches all uploaded projects from here
app.get('/api/projects', (req, res) => {
    try {
        const data = fs.readFileSync(projectsFile, 'utf8');
        res.json(JSON.parse(data));
    } catch (err) {
        res.json([]);
    }
});

// API Endpoint 2: Receive Contact Form message from website & send to Admin via Bot
app.post('/api/contact', async (req, res) => {
    const { name, contactInfo, message } = req.body;

    if (!name || !message) {
        return res.status(400).json({ success: false, error: 'Name and message are required.' });
    }

    const formattedMsg = `🌐 *New Message from Portfolio Website!*\n\n👤 *Name:* ${name}
    \n📞 *Contact/Email:* ${contactInfo || 'Not provided'}
    \n💬 *Message:*\n${message}`;

    try {
        await bot.sendMessage(ADMIN_ID, formattedMsg, { parse_mode: 'Markdown' });
        res.json({ success: true });
    } catch (err) {
        console.error('Contact form bot error:', err);
        res.status(500).json({ success: false, error: 'Failed to send message.' });
    }
});

// Start the web server
app.listen(PORT, () => {
    console.log(`🌐 Portfolio website running on http://localhost:${PORT}`);
    console.log('🤖 Telegram bot has started successfully...');
});

// Helper: Build Client Interactive Menu
function getClientMenu() {
    const buttons = [];
    if (WEB_APP_URL.startsWith('https://')) {
        buttons.push([{ text: '🎨 Open Interactive Portfolio', web_app: { url: WEB_APP_URL } }]);
    }
    buttons.push(
        [{ text: '💼 Services & Packages', callback_data: 'services' }, { text: '📝 How to Order', callback_data: 'order' }],
        [
            { text: '✈️ Telegram (@bese_design)', url: 'https://t.me/bese_design' },
            { text: '🎵 TikTok (@bese.creative)', url: 'https://www.tiktok.com/@bese.creative' }
        ]
    );
    return { inline_keyboard: buttons };
}

// 1. /start command
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const userFirstName = msg.from.first_name;
    trackUser(chatId);

    if (chatId.toString() === ADMIN_ID) {
        const adminMarkup = WEB_APP_URL.startsWith('https://') ? {
            inline_keyboard: [[{ text: '🎨 Open Portfolio', web_app: { url: WEB_APP_URL } }]]
        } : undefined;

        bot.sendMessage(
            chatId,
            `👋 Welcome back, *${userFirstName}*!\n\n📸 *Publish Work:* Send a photo with a caption (\`#web\`, \`#logo\`, \`#poster\`, \`#branding\`, \`#social\`).\n📋 \`/list\` — View all uploaded projects\n🗑️ \`/delete\` or \`/delete 2\` — Delete last or specific project\n📊 \`/stats\` — View bot & portfolio statistics\n💬 *Reply* directly to any client message to chat back!`,
            { parse_mode: 'Markdown', reply_markup: adminMarkup }
        );
    } else {
        const welcomeMessage = `👋 Hey *${userFirstName}*!\n\nWelcome to *Bese Creative* — Graphics Design & Web Development Studio.\n\nChoose an option below or simply *type your project details here* to message Besufikad directly!`;
        bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown', reply_markup: getClientMenu() });
    }
});

// Handle Client Interactive Menu Button Clicks
bot.on('callback_query', (query) => {
    const chatId = query.message.chat.id;
    const action = query.data;
    bot.answerCallbackQuery(query.id);

    if (action === 'services') {
        bot.sendMessage(
            chatId,
            `💼 *Services & Solutions*\n\n🎨 *Logo & Brand Identity* — Custom logos, brand guidelines & business cards.
            \n📱 *Social Media & Posters* — Flyers, banners, Instagram & TikTok graphics.
            \n💻 *Web Design & Development* — Modern portfolio & business websites.
            \n🤖 *Telegram Bots* — Automated business bots & Mini Apps.
            \n\n✍️ _Want a custom quote? Just type your project idea below!_`,
            { parse_mode: 'Markdown' }
        );
    } else if (action === 'order') {
        bot.sendMessage(
            chatId,
            `📝 *How to Start a Project*\n\n1️⃣ Tell me what you need (Logo, Poster, or Website) right here in the chat.
            \n2️⃣ We discuss timeline, details, and pricing.
            \n3️⃣ I create initial concepts and refine them based on your feedback.
            \n4️⃣ You receive your final high-resolution files or live website!\n\n👇 *Send your message now to get started:*`,
            { parse_mode: 'Markdown' }
        );
    }
});

bot.on('message', (msg) => {
  const chatId = msg.chat.id;

  if (msg.web_app_data && msg.web_app_data.data) {
    try {
      const data = JSON.parse(msg.web_app_data.data);
      const adminText =
        `🛒 *New Mini App Order*\n` +
        `👤 *Client:* ${data.name || 'N/A'}\n` +
        `🛠 *Service:* ${data.service || 'N/A'}\n` +
        `💰 *Quote:* ${data.quote || 'N/A'}\n` +
        `📝 *Notes:* ${data.notes || '-'}`;

      if (ADMIN_ID) {
        bot.sendMessage(ADMIN_ID, adminText, { parse_mode: 'Markdown' });
      }
      bot.sendMessage(chatId, '✅ Your order has been sent! We will contact you shortly.');
    } catch (err) {
      console.error('Mini App data parse error:', err);
      bot.sendMessage(chatId, '⚠️ Could not read the data. Please try again.');
    }
  }
});


// Admin Command: /list all uploaded projects
bot.onText(/\/list/, (msg) => {
    const chatId = msg.chat.id;
    if (chatId.toString() !== ADMIN_ID) return;

    try {
        const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
        if (projects.length === 0) {
            return bot.sendMessage(chatId, 'ℹ️ No projects uploaded yet.');
        }

        const listText = projects
            .map((p, index) => `*${index + 1}.* ${p.caption} _(${p.date})_`)
            .join('\n');

        bot.sendMessage(
            chatId,
            `📋 *Uploaded Portfolio Projects (${projects.length}):*\n\n${listText}\n\n💡 _Tip: Send \`/delete 2\` to remove item #2._`,
            { parse_mode: 'Markdown' }
        );
    } catch (err) {
        bot.sendMessage(chatId, '❌ Error loading project list.');
    }
});

// Admin Command: /stats
bot.onText(/\/stats/, (msg) => {
    const chatId = msg.chat.id;
    if (chatId.toString() !== ADMIN_ID) return;

    try {
        const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
        const users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));

        bot.sendMessage(
            chatId,
            `📊 *Bese Creative Statistics*\n\n🖼️ *Published Projects:* ${projects.length}\n👥 *Total Bot Visitors:* ${users.length}\n🟢 *Server Status:* Online`,
            { parse_mode: 'Markdown' }
        );
    } catch (err) {
        bot.sendMessage(chatId, '❌ Error fetching stats.');
    }
});

// Admin Command: /delete or /delete <number>
bot.onText(/\/delete(?:\s+(\d+))?/, (msg, match) => {
    const chatId = msg.chat.id;
    if (chatId.toString() !== ADMIN_ID) return;

    try {
        const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
        if (projects.length === 0) {
            return bot.sendMessage(chatId, 'ℹ️ No projects to delete.');
        }

        const index = match[1] ? parseInt(match[1], 10) - 1 : 0;
        if (index < 0 || index >= projects.length) {
            return bot.sendMessage(chatId, `⚠️ Invalid number. Send \`/list\` to see valid project numbers (1 to ${projects.length}).`, { parse_mode: 'Markdown' });
        }

        const [removed] = projects.splice(index, 1);
        fs.writeFileSync(projectsFile, JSON.stringify(projects, null, 2));

        const imgPath = path.join(__dirname, 'public', removed.image);
        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);

        bot.sendMessage(chatId, `🗑️ Deleted project #${index + 1}: "${removed.caption}"`);
    } catch (err) {
        bot.sendMessage(chatId, '❌ Error deleting project.');
    }
});

// 2. Handle messages, Admin photo uploads & Direct Admin Replies
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    trackUser(chatId);

    if (msg.text && /^\/(start|delete|list|stats)/.test(msg.text)) return;

    // When YOU (Admin) send a message
    if (chatId.toString() === ADMIN_ID) {
        // Case A: Admin replies to a client's forwarded message
        if (msg.reply_to_message && msg.reply_to_message.text) {
            const idMatch = msg.reply_to_message.text.match(/ClientID:\s*(\d+)/);
            if (idMatch && msg.text) {
                const targetClientId = idMatch[1];
                try {
                    await bot.sendMessage(targetClientId, `💬 *Reply from Besufikad:*\n\n${msg.text}`, { parse_mode: 'Markdown' });
                    return bot.sendMessage(chatId, '✅ Reply sent directly to the client!');
                } catch (err) {
                    return bot.sendMessage(chatId, '❌ Failed to deliver reply to client.');
                }
            }
        }

        // Case B: Admin uploads a photo to portfolio
        if (msg.photo) {
            try {
                const caption = msg.caption || 'Untitled Project';
                const photo = msg.photo[msg.photo.length - 1];
                
                await bot.sendMessage(chatId, '⏳ Uploading photo to your portfolio...');

                const downloadedFilePath = await bot.downloadFile(photo.file_id, uploadsDir);
                const fileName = path.basename(downloadedFilePath);

                const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
                const newProject = {
                    id: Date.now(),
                    caption: caption,
                    image: `/uploads/${fileName}`,
                    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                };

                projects.unshift(newProject);
                fs.writeFileSync(projectsFile, JSON.stringify(projects, null, 2));

                await bot.sendMessage(chatId, `✅ Published to your portfolio!\n\nTitle: "${caption}"`);
            } catch (error) {
                console.error('Upload error:', error);
                bot.sendMessage(chatId, `❌ Failed to save photo: ${error.message}`);
            }
        } else {
            bot.sendMessage(chatId, 'ℹ️ Send a photo with a caption to publish, use `/list`, `/delete`, `/stats`, or *reply* to a client message.', { parse_mode: 'Markdown' });
        }
    } 
        

    // When a CLIENT sends a message
    else {
        bot.sendMessage(chatId, '✅ Your message has been sent to Besufikad! He will reply to you shortly.');

        const clientName = msg.from.first_name || 'Unknown';
        const clientUsername = msg.from.username ? `@${msg.from.username}` : 'No Username';
        
        bot.sendMessage(
            ADMIN_ID,
            `📩 *New Client Message!*\n\n👤 Name: ${clientName}
            \n🔗 Account: ${clientUsername}
            \n🆔 ClientID: ${chatId}
            \n💬 Message:\n${msg.text || '[Sent a photo/file]'}
            \n\n↩️ _Reply to this message to answer directly._`,
            { parse_mode: 'Markdown' }
        );
        
        if (!msg.text) {
            bot.forwardMessage(ADMIN_ID, chatId, msg.message_id);
        }
    }
});

// In-memory order tracker (easy starter setup)
const orders = {
  "BESE-101": {
    client: "Sample Client",
    service: "Logo Design",
    status: "In Progress",
    note: "Initial concepts are being drafted."
  }
};

// Client command to check order/project status: /track BESE-101
bot.onText(/^\/track(?:\s+(\S+))?/i, (msg, match) => {
  const chatId = msg.chat.id;
  const code = match && match[1] ? match[1].trim().toUpperCase() : "";

  if (!code) {
    return bot.sendMessage(
      chatId,
      "Please enter an Order ID.\nExample: `/track BESE-101`",
      { parse_mode: "Markdown" }
    );
  }

  const order = orders[code];
  if (!order) {
    return bot.sendMessage(
      chatId,
      `❌ Order *${code}* was not found. Please check the code or contact @bese_design.`,
      { parse_mode: "Markdown" }
    );
  }

  const reply = [
    `📦 *Order Status: ${code}*`,
    `• *Service:* ${order.service}`,
    `• *Status:* *${order.status}*`,
    `• *Update:* ${order.note}`
  ].join("\n");

  bot.sendMessage(chatId, reply, { parse_mode: "Markdown" });
});

// Admin command to update order status: /setstatus BESE-101 Completed | Ready for delivery
bot.onText(/^\/setstatus\s+(\S+)\s+([^|]+)(?:\|\s*(.+))?/i, (msg, match) => {
  if (String(msg.from.id) !== String(ADMIN_ID)) {
    return bot.sendMessage(msg.chat.id, "This command is restricted to the admin.");
  }

  const code = match[1].trim().toUpperCase();
  const status = match[2].trim();
  const note = match[3] ? match[3].trim() : "Status updated.";

  if (!orders[code]) {
    orders[code] = {
      client: "Client",
      service: "Design / Web Project",
      status,
      note
    };
  } else {
    orders[code].status = status;
    orders[code].note = note;
  }

  bot.sendMessage(
    msg.chat.id,
    `✅ *${code}* updated to *${status}*.\nNote: ${note}`,
    { parse_mode: "Markdown" }
  );
});


