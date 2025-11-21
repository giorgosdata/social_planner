const API_URL = "http://127.0.0.1:8000";

let currentFilter = "all"; // all | planned | posted
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let selectedDate = null;
let cachedPosts = [];

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function formatDateYMD(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function formatSelectedDateLabel() {
  if (!selectedDate) return "All dates";
  const d = selectedDate;
  return `Date: ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

async function addPost() {
  const title = document.getElementById('title').value.trim();
  const caption = document.getElementById('caption').value.trim();
  const hashtags = document.getElementById('hashtags').value.trim();
  const date = document.getElementById('date').value;

  if (!title || !caption || !date) {
    alert("Title, caption και date είναι υποχρεωτικά 🙂");
    return;
  }

  const data = { title, caption, hashtags, date };

  const res = await fetch(`${API_URL}/posts`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  });

  const json = await res.json();
  console.log("Created:", json);
  clearForm();
  loadPosts();
}

function clearForm() {
  document.getElementById('title').value = "";
  document.getElementById('caption').value = "";
  document.getElementById('hashtags').value = "";
  document.getElementById('date').value = "";
  document.getElementById('tone').value = "";
  document.getElementById('aiSuggestions').innerHTML = "";
}

// 🔥 εδώ είναι η “μαγεία” που θες
async function generateCaptionAI() {
  const title = document.getElementById('title').value.trim();
  const hashtags = document.getElementById('hashtags').value.trim();
  const tone = document.getElementById('tone').value.trim();

  if (!title) {
    alert("Βάλε τουλάχιστον title για να σου φτιάξει caption 🙂");
    return;
  }

  const aiBox = document.getElementById('aiSuggestions');
  aiBox.innerHTML = "<p>Generating captions... ⏳</p>";

  const body = { title, hashtags, tone };

  try {
    const res = await fetch(`${API_URL}/generate_caption`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "AI request failed");
    }

    const json = await res.json();
    const captions = json.captions || [];

    if (!captions.length) {
      aiBox.innerHTML = "<p>Δεν βρέθηκαν προτάσεις. Δοκίμασε ξανά.</p>";
      return;
    }

    // 👉 ΔΙΑΛΕΓΕΙ ΤΥΧΑΙΑ ΜΙΑ ΠΡΟΤΑΣΗ & ΤΗ ΒΑΖΕΙ ΣΤΟ CAPTION
    const randomCaption = captions[Math.floor(Math.random() * captions.length)];
    document.getElementById('caption').value = randomCaption;

    // και συνεχίζουμε να δείχνουμε όλες τις προτάσεις από κάτω, αν θες να αλλάξεις
    aiBox.innerHTML = `
      <h4>AI suggestions (click to use):</h4>
      ${captions.map(c => `
        <div class="ai-suggestion-item" onclick="useAISuggestion('${c.replace(/'/g, "\\'")}')">
          ${c}
        </div>
      `).join("")}
    `;
  } catch (e) {
    console.error(e);
    aiBox.innerHTML = `<p>AI error: ${e.message}</p>`;
  }
}

function useAISuggestion(text) {
  document.getElementById('caption').value = text;
}

// ----------------------
// Data + rendering
// ----------------------
async function loadPosts() {
  const res = await fetch(`${API_URL}/posts`);
  cachedPosts = await res.json();
  render();
}

function render() {
  renderCalendar();
  renderPostList();
}

function getFilteredPosts() {
  let posts = [...cachedPosts];

  if (currentFilter !== "all") {
    posts = posts.filter(p => p.status === currentFilter);
  }

  if (selectedDate) {
    const ymd = formatDateYMD(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate()
    );
    posts = posts.filter(p => p.date === ymd);
  }

  return posts;
}

function renderPostList() {
  const posts = getFilteredPosts();
  const container = document.getElementById('posts');
  const listTitle = document.getElementById('listTitle');
  listTitle.textContent = formatSelectedDateLabel();

  if (!posts.length) {
    container.innerHTML = `<p>No posts for this selection. Add your first idea! ✏️</p>`;
    return;
  }

  container.innerHTML = posts.map(p => `
    <div class="post">
      <div class="post-header">
        <h3>${p.title}</h3>
        <span class="status-badge ${p.status === "posted" ? "status-posted" : "status-planned"}">
          ${p.status || "planned"}
        </span>
      </div>
      <p>${p.caption}</p>
      <small>${p.hashtags || ""}</small>
      <div class="post-footer">
        <span>📅 ${p.date}</span>
        <div>
          ${p.status !== "posted"
            ? `<button onclick="markPosted(${p.id})">Posted ✅</button>`
            : ""
          }
          <button class="delete" onclick="deletePost(${p.id})">Delete 🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const label = document.getElementById('calendarLabel');

  label.textContent = `${monthNames[currentMonth]} ${currentYear}`;

  grid.innerHTML = "";

  const daysHeader = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  daysHeader.forEach(d => {
    const div = document.createElement("div");
    div.className = "calendar-day-header";
    div.textContent = d;
    grid.appendChild(div);
  });

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "calendar-day empty";
    grid.appendChild(empty);
  }

  const filteredByStatus = currentFilter === "all"
    ? cachedPosts
    : cachedPosts.filter(p => p.status === currentFilter);

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = formatDateYMD(currentYear, currentMonth, day);
    const postsForDay = filteredByStatus.filter(p => p.date === dateStr);

    const cell = document.createElement("div");
    cell.className = "calendar-day";
    if (postsForDay.length) {
      cell.classList.add("has-posts");
    }

    if (selectedDate) {
      const selStr = formatDateYMD(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate()
      );
      if (selStr === dateStr) {
        cell.classList.add("selected");
      }
    }

    cell.dataset.date = dateStr;

    const numberSpan = document.createElement("div");
    numberSpan.className = "calendar-day-number";
    numberSpan.textContent = day;

    cell.appendChild(numberSpan);

    if (postsForDay.length) {
      const countSpan = document.createElement("div");
      countSpan.className = "calendar-day-count";
      countSpan.textContent = `${postsForDay.length} post${postsForDay.length > 1 ? "s" : ""}`;
      cell.appendChild(countSpan);
    }

    cell.addEventListener("click", () => {
      const sel = selectedDate
        ? formatDateYMD(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
        : null;
      if (sel === dateStr) {
        selectedDate = null;
      } else {
        selectedDate = new Date(currentYear, currentMonth, day);
      }
      render();
    });

    grid.appendChild(cell);
  }
}

async function markPosted(id) {
  const res = await fetch(`${API_URL}/posts/${id}/status?status=posted`, {
    method: 'PATCH'
  });

  const json = await res.json();
  console.log("Updated:", json);
  loadPosts();
}

async function deletePost(id) {
  if (!confirm("Σίγουρα θες να διαγράψεις αυτό το post;")) return;

  const res = await fetch(`${API_URL}/posts/${id}`, {
    method: 'DELETE'
  });

  const json = await res.json();
  console.log("Deleted:", json);
  loadPosts();
}

// Events
document.getElementById('addBtn').addEventListener('click', addPost);
document.getElementById('aiBtn').addEventListener('click', generateCaptionAI);

const filterButtons = document.querySelectorAll('.filter-btn');
filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    filterButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentFilter = btn.dataset.filter;
    render();
  });
});

document.getElementById('prevMonthBtn').addEventListener('click', () => {
  if (currentMonth === 0) {
    currentMonth = 11;
    currentYear -= 1;
  } else {
    currentMonth -= 1;
  }
  render();
});

document.getElementById('nextMonthBtn').addEventListener('click', () => {
  if (currentMonth === 11) {
    currentMonth = 0;
    currentYear += 1;
  } else {
    currentMonth += 1;
  }
  render();
});

document.getElementById('clearDateBtn').addEventListener('click', () => {
  selectedDate = null;
  render();
});

// αρχικό load
loadPosts();
