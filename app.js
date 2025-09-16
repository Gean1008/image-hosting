// Простая клиентская логика загрузчика + генерация кодов (без авторизации)
(() => {
  const fileInput = document.getElementById('fileInput');
  const dropzone = document.getElementById('dropzone');
  const browseBtn = document.getElementById('browseBtn');
  const uploadBtn = document.getElementById('uploadBtn');
  const fileList = document.getElementById('fileList');
  const queueSection = document.getElementById('queue');
  const resultsSection = document.getElementById('results');
  const cards = document.getElementById('cards');

  let files = [];

  function humanSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
    return (bytes/(1024*1024)).toFixed(2) + ' MB';
  }

  function renderQueue() {
    fileList.innerHTML = '';
    if (!files.length) {
      queueSection.classList.add('hidden');
      uploadBtn.disabled = true;
      return;
    }
    queueSection.classList.remove('hidden');
    uploadBtn.disabled = false;

    files.forEach((f, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      const img = document.createElement('img');
      img.className='file-thumb';
      img.src = URL.createObjectURL(f);
      const meta = document.createElement('div');
      meta.className='file-meta';
      meta.innerHTML = `<p class="file-name">${f.name}</p><div class="file-size">${humanSize(f.size)}</div>`;

      const actions = document.createElement('div');
      actions.className='file-actions';
      const removeBtn = document.createElement('button');
      removeBtn.className='btn';
      removeBtn.textContent='Удалить';
      removeBtn.onclick = () => {
        files.splice(idx,1);
        renderQueue();
      };
      actions.appendChild(removeBtn);

      li.appendChild(img);
      li.appendChild(meta);
      li.appendChild(actions);
      fileList.appendChild(li);
    });
  }

  dropzone.addEventListener('click', () => fileInput.click());
  browseBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });

  fileInput.addEventListener('change', (e) => {
    addFiles(Array.from(e.target.files));
    fileInput.value = '';
  });

  ;['dragenter','dragover'].forEach(ev => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      dropzone.classList.add('dragover');
    });
  });

  ;['dragleave','drop'].forEach(ev => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const dropped = Array.from(e.dataTransfer.files || []);
    addFiles(dropped);
  });

  function addFiles(list){
    const images = list.filter(f => f.type.startsWith('image/'));
    files = files.concat(images);
    // limit small for demo
    if (files.length > 30) files = files.slice(0,30);
    renderQueue();
  }

  uploadBtn.addEventListener('click', async () => {
    if (!files.length) return;
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Загрузка...';
    const uploaded = [];
    for (const f of files) {
      try {
        const form = new FormData();
        // создаём уникальное имя (timestamp + random)
        const ext = (f.name.match(/\.[^\.]+$/) || ['.jpg'])[0];
        const unique = `${Date.now()}-${Math.random().toString(36).slice(2,9)}${ext}`;
        form.append('file', f, unique);

        // POST на /upload (настроить backend по необходимости)
        const res = await fetch('/upload', { method: 'POST', body: form });
        if (!res.ok) throw new Error('Ошибка сети');
        const data = await res.json();
        // ожидаем, что backend вернёт поле url, например "/uploads/unique.jpg"
        uploaded.push({ original: f.name, url: data.url });
      } catch (err) {
        uploaded.push({ original: f.name, url: null, error: err.message || 'upload error' });
      }
    }

    files = [];
    renderQueue();
    renderResults(uploaded);
    uploadBtn.disabled = false;
    uploadBtn.textContent = 'Загрузить';
  });

  function renderResults(list) {
    cards.innerHTML = '';
    if (!list.length) { resultsSection.classList.add('hidden'); return; }
    resultsSection.classList.remove('hidden');

    list.forEach(item => {
      const card = document.createElement('div');
      card.className = 'card';

      const img = document.createElement('img');
      img.className = 'preview-img';
      img.alt = item.original;
      img.src = item.url ? item.url : '';

      const name = document.createElement('div');
      name.innerHTML = `<strong>${item.original}</strong>`;

      const linkRow = document.createElement('div');
      linkRow.className = 'link-row';

      const input = document.createElement('input');
      input.className = 'link-input';
      input.readOnly = true;
      input.value = item.url || '';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'icon-btn';
      copyBtn.textContent = 'Копировать';
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(input.value).then(()=> {
          copyBtn.textContent = 'Скопировано';
          setTimeout(()=> copyBtn.textContent = 'Копировать', 1200);
        }).catch(()=> alert('Не удалось скопировать'));
      };

      linkRow.appendChild(input);
      linkRow.appendChild(copyBtn);

      const codes = document.createElement('div');
      codes.className = 'codes';

      if (item.url) {
        const htmlImg = `<img src="${item.url}" alt="${escapeHtml(item.original)}">`;
        const htmlLinked = `<a href="${item.url}"><img src="${item.url}" alt="${escapeHtml(item.original)}"></a>`;
        const markdown = `![${escapeHtml(item.original)}](${item.url})`;
        const bbcode = `[img]${item.url}[/img]`;

        codes.innerHTML = `<div class="code-block"><strong>HTML:</strong>\n${htmlImg}</div>
                           <div class="code-block"><strong>HTML linked:</strong>\n${htmlLinked}</div>
                           <div class="code-block"><strong>Markdown:</strong>\n${markdown}</div>
                           <div class="code-block"><strong>BBCode:</strong>\n${bbcode}</div>`;
      } else {
        codes.innerHTML = `<div class="code-block" style="color:var(--danger)"><strong>Ошибка:</strong> ${escapeHtml(item.error || 'Неизвестная ошибка')}</div>`;
      }

      card.appendChild(img);
      card.appendChild(name);
      card.appendChild(linkRow);
      card.appendChild(codes);

      cards.appendChild(card);
    });
  }

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, (m) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  // -------- Демо-картинки -----------
    const demoImages = [
    { original: "mountain.jpg", url: "https://picsum.photos/id/1018/600/400" },
    { original: "fjords.jpg", url: "https://picsum.photos/id/1015/600/400" },
    { original: "bears.jpg", url: "https://picsum.photos/id/1020/600/400" }
    ];

    renderResults(demoImages);

    // ------- Фон-карусель -------
    const carousel = document.getElementById('bgCarousel');
    const slides = carousel.querySelectorAll('img');
    let current = 0;

    setInterval(() => {
    slides[current].classList.remove('active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('active');
    }, 7000); // каждые 7 секунд

})();
