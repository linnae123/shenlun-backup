<template>
  <div class="app-container" :style="{ paddingBottom: isLearningView ? '0px' : '80px' }">
    <!-- 顶部导航栏 -->
    <div class="app-header">
      <div class="header-left">
        <button v-if="isLearningView" class="icon-btn" @click="goBack">⬅</button>
        <span v-else>📖 申论词库</span>
      </div>
      <div class="header-right">
        <button v-if="currentView === 'home'" class="icon-btn wrong-btn" @click="goToWrongList">
          <span class="icon">📕</span>
          <span v-if="wrongList.length > 0" class="badge">{{ wrongList.length }}</span>
        </button>
      </div>
    </div>

    <!-- 页面内容区域 -->
    <div class="view-content">
      
      <!-- 1. 首页列表 -->
      <div v-if="currentView === 'home'" class="home-view">
        <div class="category-list">
          <div 
            v-for="(cards, category) in groupedCards" 
            :key="category" 
            class="category-card"
            @click="startLearning(category)"
          >
            <div class="category-info">
              <h3>{{ category }}</h3>
              <p>共 {{ cards.length }} 张卡片</p>
            </div>
            <span class="enter-arrow">➜</span>
          </div>
        </div>
      </div>

      <!-- 2. 分类学习页面 & 3. 错题集混合练习页面 -->
      <div v-else-if="isLearningView" class="learn-view">
        <!-- 进度条 -->
        <div class="learning-progress-container">
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: progressPercent + '%' }"></div>
          </div>
          <div class="progress-text">
            {{ currentCardIndex + 1 }} / {{ currentLearnCards.length }}
          </div>
        </div>

        <div v-if="currentLearnCards.length === 0" class="empty-state">
          🎉 本轮学习已完成！<br><br>
          <button class="btn-primary" @click="goBack">返回列表</button>
        </div>
        <div v-else class="card-box">
          <div v-if="currentView === 'wrong'" class="question-label" style="color: #dc3545;">
            【错题复习 · 共 {{ wrongList.length }} 道】
          </div>
          <div v-else class="question-label">请选出以下关键词的规范表述：</div>
          
          <div class="question-keyword">{{ currentCard.keyword }}</div>
          
          <div class="options-grid">
            <div 
              v-for="(option, index) in options" 
              :key="index"
              class="option-item"
              :class="{
                'selected': selectedOption === option,
                'correct': isAnswered && option === currentCard.expression,
                'wrong': isAnswered && selectedOption === option && option !== currentCard.expression
              }"
              @click="selectOption(option)"
            >
              <span class="option-label">{{ ['A', 'B', 'C', 'D'][index] }}</span>
              <span class="option-text">{{ option }}</span>
            </div>
          </div>

          <div class="action-bar">
            <button class="btn-skip" @click="skipCard">跳过</button>
            <button class="btn-confirm" @click="confirmAnswer" :disabled="!selectedOption || isAnswered">确认</button>
          </div>

          <div v-if="isAnswered" class="feedback-overlay" :class="{ 'correct-bg': isCorrect, 'wrong-bg': !isCorrect }">
            <div class="feedback-text">
              <div v-if="isCorrect">
                <span>✅ 回答正确！</span>
                <div style="font-size: 14px; margin-top: 5px; font-weight: normal; opacity: 0.9;">2秒后下一题...</div>
              </div>
              <div v-else>
                <span>❌ 回答错误，正确答案：{{ currentCard.expression }}</span>
                <div style="font-size: 14px; margin-top: 5px; font-weight: normal; opacity: 0.9;">⚡ (已自动加入错题集)</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 4. 我的 -->
      <div v-else-if="currentView === 'mine'" class="mine-view">
        <div class="empty-state">😄 个人中心建设中...</div>
      </div>

    </div>

    <!-- 底部固定导航栏 -->
    <div class="bottom-nav" v-if="!isLearningView">
      <div class="nav-item" :class="{ active: currentView === 'home' }" @click="switchView('home')">
        <span class="nav-icon">🏠</span>
        <span>首页</span>
      </div>
      <div class="nav-item" :class="{ active: currentView === 'wrong' }" @click="goToWrongList">
        <span class="nav-icon">📕</span>
        <span>错题集</span>
        <span v-if="wrongList.length > 0" class="nav-badge">{{ wrongList.length }}</span>
      </div>
      <div class="nav-item" :class="{ active: currentView === 'mine' }" @click="switchView('mine')">
        <span class="nav-icon">👤</span>
        <span>我的</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';

// === 状态管理 ===
const allCards = ref([]);
const groupedCards = computed(() => {
  const groups = {};
  allCards.value.forEach(card => {
    if (!groups[card.category]) groups[card.category] = [];
    groups[card.category].push(card);
  });
  return groups;
});

// 视图切换状态
const currentView = ref('home');
const selectedCategory = ref('');

// 学习状态
const currentLearnCards = ref([]);
const currentCardIndex = ref(0);
const options = ref([]);
const selectedOption = ref(null);
const isAnswered = ref(false);
const isCorrect = ref(false);
let timer = null;

// 错题集
const wrongList = ref([]);

// === 计算属性 ===
const isLearningView = computed(() => currentView.value === 'learning' || currentView.value === 'wrong');
const currentCard = computed(() => currentLearnCards.value[currentCardIndex.value] || {});
const progressPercent = computed(() => {
  if (currentLearnCards.value.length === 0) return 0;
  return ((currentCardIndex.value + 1) / currentLearnCards.value.length) * 100;
});

// === 初始化 ===
const fetchAllCards = async () => {
  try {
    const res = await fetch('/api/init');
    const data = await res.json();
    if (data && data.cards) {
      allCards.value = data.cards;
    }
  } catch (error) {
    console.error('获取数据失败:', error);
  }
};

const loadWrongList = () => {
  const stored = localStorage.getItem('wrongList');
  if (stored) {
    wrongList.value = JSON.parse(stored);
  }
};

const saveWrongList = () => {
  localStorage.setItem('wrongList', JSON.stringify(wrongList.value));
};

// === 视图切换 ===
const switchView = (view) => {
  if (timer) clearTimeout(timer);
  currentView.value = view;
  selectedOption.value = null;
  isAnswered.value = false;
};

const goBack = () => {
  switchView('home');
};

// === 开始学习限制 ===
const startLearning = (category) => {
  selectedCategory.value = category;
  const categoryCards = groupedCards.value[category] || [];
  
  // 随机打乱，并控制单次学习最多 50 道题
  const shuffledCards = [...categoryCards].sort(() => Math.random() - 0.5);
  const limit = Math.min(50, shuffledCards.length); // 如果不足50，则全部展示
  currentLearnCards.value = shuffledCards.slice(0, limit);
  
  currentCardIndex.value = 0;
  switchView('learning');
  setupCard();
};

const goToWrongList = () => {
  if (wrongList.value.length === 0) {
    alert('当前错题集为空，继续保持！');
    return;
  }
  const wrongCards = allCards.value.filter(card => wrongList.value.includes(card.id));
  if (wrongCards.length === 0) {
    wrongList.value = [];
    saveWrongList();
    alert('错题已清空！');
    return;
  }
  currentLearnCards.value = wrongCards.sort(() => Math.random() - 0.5);
  currentCardIndex.value = 0;
  switchView('wrong');
  setupCard();
};

// === 学习核心逻辑 ===
const generateOptions = (card, pool) => {
  const correct = card.expression;
  let distractors = pool
    .filter(c => c.expression !== correct)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map(c => c.expression);
  while(distractors.length < 3) distractors.push('(其他选项)');
  return [correct, ...distractors].sort(() => Math.random() - 0.5);
};

const setupCard = () => {
  selectedOption.value = null;
  isAnswered.value = false;
  isCorrect.value = false;
  if (timer) clearTimeout(timer);
  if (currentCard.value.id) {
    options.value = generateOptions(currentCard.value, allCards.value);
  }
};

const selectOption = (option) => {
  if (isAnswered.value) return;
  selectedOption.value = option;
};

const confirmAnswer = async () => {
  if (!selectedOption.value || isAnswered.value) return;
  const correct = selectedOption.value === currentCard.value.expression;
  isCorrect.value = correct;
  isAnswered.value = true;

  const quality = correct ? 3 : 1;
  try {
    await fetch('/api/cards/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: currentCard.value.id, quality })
    });
  } catch (error) {}

  if (!correct) {
    if (!wrongList.value.includes(currentCard.value.id)) {
      wrongList.value.push(currentCard.value.id);
      saveWrongList();
    }
  } else {
    if (currentView.value === 'wrong' && wrongList.value.includes(currentCard.value.id)) {
      const index = wrongList.value.indexOf(currentCard.value.id);
      if (index > -1) {
        wrongList.value.splice(index, 1);
        saveWrongList();
      }
    }
  }

  timer = setTimeout(() => {
    nextCard();
  }, 2000);
};

const skipCard = () => {
  if (timer) clearTimeout(timer);
  nextCard();
};

const nextCard = () => {
  if (currentCardIndex.value < currentLearnCards.value.length - 1) {
    currentCardIndex.value += 1;
    setupCard();
  } else {
    currentLearnCards.value = [];
    if (currentView.value === 'wrong' && wrongList.value.length === 0) {
      alert('🎉 恭喜！你已完全掌握所有错题！');
    }
  }
};

// 生命周期
onMounted(() => {
  fetchAllCards();
  loadWrongList();
});
</script>

<style scoped>
/* 基础重置与移动端适配 */
.app-container {
  max-width: 500px;
  width: 100%;
  margin: 0 auto;
  background: #f5f7fa;
  min-height: 100vh;
  font-family: sans-serif;
  position: relative;
  /* 过渡动画让导航栏隐藏时的视觉更平滑 */
  transition: padding-bottom 0.3s ease;
}

/* 顶部导航 */
.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: white;
  position: sticky;
  top: 0;
  z-index: 50;
}
.app-header .icon-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  position: relative;
}
.header-left { font-size: 18px; font-weight: bold; }
.header-left button { font-size: 24px; }

.wrong-btn { position: relative; }
.badge {
  position: absolute;
  top: -6px;
  right: -8px;
  background: #ff4d4f;
  color: white;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 50%;
  font-weight: bold;
}

.view-content { padding: 0 20px; margin-top: 10px; }

/* 首页单元列表 */
.category-card {
  background: white;
  padding: 20px 25px;
  border-radius: 12px;
  margin-bottom: 15px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  cursor: pointer;
}
.category-card h3 { margin: 0 0 5px 0; font-size: 17px; color: #333; }
.category-card p { margin: 0; font-size: 13px; color: #888; }
.category-card .enter-arrow { font-size: 20px; color: #ccc; }

/* === 学习页专属进度条 === */
.learning-progress-container {
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 15px;
}
.progress-bar-bg {
  flex: 1;
  height: 8px;
  background: #e9ecef;
  border-radius: 10px;
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  background: #007bff;
  transition: width 0.2s ease;
  border-radius: 10px;
}
.progress-text {
  color: #666;
  font-size: 14px;
  font-weight: 500;
  min-width: 45px;
  text-align: right;
}

/* 卡片学习区域 */
.card-box {
  background: white;
  padding: 25px 20px;
  border-radius: 16px;
  margin-top: 10px;
  position: relative;
  overflow: hidden;
  box-shadow: 0 4px 15px rgba(0,0,0,0.05);
}
.question-label { color: #888; font-size: 14px; text-align: center; margin-bottom: 15px; }
.question-keyword { font-size: 22px; font-weight: bold; text-align: center; margin-bottom: 30px; color: #222; }

/* 选项 */
.options-grid { display: flex; flex-direction: column; gap: 12px; }
.option-item {
  display: flex;
  align-items: center;
  background: #f8f9fc;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #e0e5eb;
  cursor: pointer;
  transition: all 0.2s;
}
.option-item:hover:not(.correct):not(.wrong) { background: #eff2f7; }
.option-label {
  background: #eee;
  color: #666;
  width: 24px;
  height: 24px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  font-size: 12px;
  margin-right: 15px;
  font-weight: bold;
}
.option-item.selected { border-color: #007bff; background: #f0f7ff; }
.option-item.correct { border-color: #28a745; background: #d4edda; }
.option-item.correct .option-label { background: #28a745; color: white; }
.option-item.wrong { border-color: #dc3545; background: #f8d7da; }
.option-item.wrong .option-label { background: #dc3545; color: white; }

.action-bar {
  display: flex;
  gap: 15px;
  margin-top: 25px;
}
.action-bar button {
  flex: 1;
  padding: 12px;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  cursor: pointer;
}
.btn-skip { background: #e9ecef; color: #666; }
.btn-confirm { background: #007bff; color: white; }
.btn-confirm:disabled { background: #ccc; cursor: not-allowed; }

/* 反馈遮罩 */
.feedback-overlay {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  padding: 20px;
  text-align: center;
  color: white;
  font-weight: bold;
  font-size: 18px;
}
.feedback-overlay.correct-bg { background: rgba(40, 167, 69, 0.9); }
.feedback-overlay.wrong-bg { background: rgba(220, 53, 69, 0.9); }

.empty-state { text-align: center; margin-top: 40px; color: #666; }
.btn-primary { background: #007bff; color: white; padding: 12px 24px; border: none; border-radius: 8px; font-size: 16px; cursor: pointer; }

/* 底部固定导航栏 */
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  max-width: 500px;
  margin: 0 auto;
  right: 0;
  background: white;
  display: flex;
  justify-content: space-around;
  padding: 10px 0 20px 0;
  border-top: 1px solid #eaeaea;
  z-index: 999;
}
.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 12px;
  color: #999;
  cursor: pointer;
  position: relative;
}
.nav-icon { font-size: 20px; margin-bottom: 4px; }
.nav-item.active { color: #007bff; font-weight: bold; }
.nav-badge {
  position: absolute;
  top: -4px;
  right: -10px;
  background: #ff4d4f;
  color: white;
  border-radius: 50%;
  padding: 0 6px;
  font-size: 10px;
  height: 16px;
  line-height: 16px;
}
</style>