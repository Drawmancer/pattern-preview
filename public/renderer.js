let tabs = [];
let activeTabId = null;
let scale = 1;

function getActiveTab() {
  return tabs.find(t => t.id === activeTabId);
}

// DOSYA SEÇ (HTML file input ile)
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const formData = new FormData();
  formData.append('file', file);

  fetch('/upload', {
    method: 'POST',
    body: formData
  })
  .then(response => response.json())
  .then(result => {
    if (result.success) {
      const img = new Image();
      img.onload = function() {
        const tab = {
          id: Date.now(),
          name: result.name,
          image: img,
          width: result.width,
          height: result.height,
          dpi: result.dpi || 96,
          panX: 0,
          panY: 0
        };
        
        tabs.push(tab);
        activeTabId = tab.id;
        renderTabs();
        createTabContent(tab);
        render();
      };
      img.src = 'data:image/png;base64,' + result.data;
    }
  })
  .catch(error => {
    alert('Dosya yükleme hatası: ' + error.message);
  });
  
  event.target.value = '';
}

function newImage() {
  document.getElementById('fileInput').click();
}

function renderTabs() {
  const tabsBar = document.getElementById('tabsBar');
  tabsBar.innerHTML = '';
  
  tabs.forEach(tab => {
    const div = document.createElement('div');
    div.className = 'tab' + (tab.id === activeTabId ? ' active' : '');
    div.innerHTML = `
      <span onclick="switchTab(${tab.id})">${tab.name}</span>
      <span class="tab-close" onclick="closeTab(${tab.id})">✕</span>
    `;
    tabsBar.appendChild(div);
  });
}

function switchTab(id) {
  activeTabId = id;
  renderTabs();
  render();
}

function closeTab(id) {
  tabs = tabs.filter(t => t.id !== id);
  if (activeTabId === id) {
    activeTabId = tabs.length > 0 ? tabs[0].id : null;
  }
  renderTabs();
  
  const content = document.querySelector(`[data-tab-id="${id}"]`);
  if (content) content.remove();
  
  if (activeTabId) render();
}

function createTabContent(tab) {
  const mainArea = document.getElementById('mainArea');
  
  const tabDiv = document.createElement('div');
  tabDiv.className = 'tab-content' + (tab.id === activeTabId ? ' active' : '');
  tabDiv.setAttribute('data-tab-id', tab.id);
  tabDiv.innerHTML = `
    <div class="canvas-wrapper" id="wrapper${tab.id}">
      <canvas id="canvas${tab.id}"></canvas>
    </div>
  `;
  
  mainArea.appendChild(tabDiv);
  
  const canvas = document.getElementById(`canvas${tab.id}`);
  tab.canvas = canvas;
  tab.ctx = canvas.getContext('2d', { alpha: false });
  
  const wrapper = document.getElementById(`wrapper${tab.id}`);
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let lastDistance = 0;
  
  // MOUSE EVENTS (Desktop)
  wrapper.addEventListener('mousedown', (e) => {
    if (e.button === 0 && getActiveTab().id === tab.id) {
      isDragging = true;
      dragStart = { x: e.clientX - tab.panX, y: e.clientY - tab.panY };
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (isDragging && getActiveTab().id === tab.id) {
      const newPanX = e.clientX - dragStart.x;
      const newPanY = e.clientY - dragStart.y;
      
      tab.panX = Math.min(0, newPanX);
      tab.panY = Math.min(0, newPanY);
      
      updateCanvasPosition(tab);
    }
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
  
  // TOUCH EVENTS (Mobile - Single touch drag)
  wrapper.addEventListener('touchstart', (e) => {
    if (getActiveTab().id === tab.id) {
      if (e.touches.length === 1) {
        isDragging = true;
        const touch = e.touches[0];
        dragStart = { x: touch.clientX - tab.panX, y: touch.clientY - tab.panY };
      } else if (e.touches.length === 2) {
        // Pinch zoom
        isDragging = false;
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const dx = touch1.clientX - touch2.clientX;
        const dy = touch1.clientY - touch2.clientY;
        lastDistance = Math.sqrt(dx * dx + dy * dy);
      }
    }
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (getActiveTab().id === tab.id) {
      if (isDragging && e.touches.length === 1) {
        // Single touch drag
        const touch = e.touches[0];
        const newPanX = touch.clientX - dragStart.x;
        const newPanY = touch.clientY - dragStart.y;
        
        tab.panX = Math.min(0, newPanX);
        tab.panY = Math.min(0, newPanY);
        
        updateCanvasPosition(tab);
      } else if (e.touches.length === 2) {
        // Pinch zoom
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const dx = touch1.clientX - touch2.clientX;
        const dy = touch1.clientY - touch2.clientY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (lastDistance > 0) {
          const zoomFactor = distance / lastDistance;
          const newScale = scale * zoomFactor;
          
          if (newScale >= 0.1 && newScale <= 10) {
            scale = newScale;
            document.getElementById('scaleRange').value = Math.round(scale * 100);
            document.getElementById('scaleLabel').textContent = Math.round(scale * 100) + '%';
            render();
          }
        }
        lastDistance = distance;
      }
    }
  }, { passive: true });

  document.addEventListener('touchend', () => {
    isDragging = false;
    lastDistance = 0;
  });
  
  // MOUSE WHEEL (Desktop)
  wrapper.addEventListener('wheel', (e) => {
    if (getActiveTab().id === tab.id) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.2 : 0.83;
      const newScale = scale * zoomFactor;
      
      if (newScale >= 0.1 && newScale <= 10) {
        scale = newScale;
        document.getElementById('scaleRange').value = Math.round(scale * 100);
        document.getElementById('scaleLabel').textContent = Math.round(scale * 100) + '%';
        render();
      }
    }
  }, { passive: false });
}

function updateCanvasPosition(tab) {
  if (!tab.canvas) return;
  tab.canvas.style.transform = `translate(${tab.panX}px, ${tab.panY}px) scale(${scale})`;
  tab.canvas.style.transformOrigin = '0 0';
}

function render() {
  const tab = getActiveTab();
  if (!tab) return;
  
  document.querySelectorAll('.tab-content').forEach(el => {
    el.classList.remove('active');
  });
  document.querySelector(`[data-tab-id="${tab.id}"]`).classList.add('active');
  
  const mode = document.querySelector('input[name="mode"]:checked').value;
  document.getElementById('hdControl').style.display = mode === 'halfdrop' ? 'flex' : 'none';
  document.getElementById('customControl').style.display = mode === 'custom' ? 'flex' : 'none';
  
  drawPattern(tab);
}

function drawPattern(tab) {
  if (!tab.canvas || !tab.image) return;
  
  const repeatX = parseInt(document.getElementById('repeatX').value);
  const repeatY = parseInt(document.getElementById('repeatY').value);
  const mode = document.querySelector('input[name="mode"]:checked').value;
  
  let totalWidth = tab.width * repeatX;
  let totalHeight = tab.height * repeatY;
  let loopX = repeatX;
  let loopY = repeatY;
  
  let offsetX = 0, offsetY = 0;
  
  if (mode === 'halfdrop') {
    const direction = document.getElementById('hdDirection').value;
    const ratio = parseFloat(document.getElementById('hdRatio').value);
    
    totalHeight = tab.height * (repeatY + ratio);
    loopY = repeatY + 2;
    
    if (direction === 'horizontal') {
      offsetY = -tab.height * ratio;
    } else {
      offsetX = tab.width * ratio;
    }
  } else if (mode === 'custom') {
    offsetX = parseInt(document.getElementById('offsetX').value) || 0;
    offsetY = parseInt(document.getElementById('offsetY').value) || 0;
  }
  
  tab.canvas.width = totalWidth;
  tab.canvas.height = totalHeight;
  
  tab.ctx.fillStyle = '#fff';
  tab.ctx.fillRect(0, 0, tab.canvas.width, tab.canvas.height);
  
  for (let row = 0; row < loopY; row++) {
    for (let col = 0; col < loopX; col++) {
      let drawX = col * tab.width;
      let drawY = row * tab.height;
      
      if (col % 2 === 1) {
        drawX += offsetX;
        drawY += offsetY;
      }
      
      if (drawY < totalHeight && drawY > -tab.height) {
        tab.ctx.drawImage(tab.image, drawX, drawY);
      }
    }
  }
  
  updateCanvasPosition(tab);
}

function updateScaleFromRange() {
  scale = parseInt(document.getElementById('scaleRange').value) / 100;
  document.getElementById('scaleLabel').textContent = document.getElementById('scaleRange').value + '%';
  render();
}

function resetView() {
  const tab = getActiveTab();
  if (!tab) return;
  
  tab.panX = 0;
  tab.panY = 0;
  document.getElementById('scaleRange').value = 100;
  document.getElementById('scaleLabel').textContent = '100%';
  document.getElementById('repeatX').value = 3;
  document.getElementById('repeatY').value = 3;
  document.getElementById('offsetX').value = 0;
  document.getElementById('offsetY').value = 0;
  document.querySelector('input[name="mode"][value="normal"]').checked = true;
  scale = 1;
  render();
}