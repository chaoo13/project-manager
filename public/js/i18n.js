// =====================================================
// Internationalization (i18n) Support
// =====================================================

const translations = {
  ko: {
    // Navigation
    'nav.dashboard': '대시보드',
    'nav.templates': '템플릿 관리',
    'nav.projects': '프로젝트',
    'nav.gantt': '간트 차트',

    // Common
    'common.save': '저장',
    'common.cancel': '취소',
    'common.delete': '삭제',
    'common.edit': '편집',
    'common.add': '추가',
    'common.close': '닫기',
    'common.search': '검색',
    'common.filter': '필터',
    'common.status': '상태',
    'common.name': '이름',
    'common.description': '설명',
    'common.actions': '작업',
    'common.yes': '예',
    'common.no': '아니오',
    'common.confirm': '확인',
    'common.loading': '로딩 중...',
    'common.noData': '데이터가 없습니다.',

    // Status
    'status.active': '진행 중',
    'status.completed': '완료',
    'status.on_hold': '보류',
    'status.cancelled': '취소',
    'status.pending': '대기',
    'status.in_progress': '진행중',
    'status.skipped': '스킵',

    // Dashboard
    'dashboard.title': '대시보드',
    'dashboard.totalProjects': '전체 프로젝트',
    'dashboard.activeProjects': '진행 중',
    'dashboard.delayedProjects': '지연 프로젝트',
    'dashboard.delayedTasks': '지연된 태스크',
    'dashboard.noDelayedTasks': '지연된 태스크가 없습니다.',
    'dashboard.upcomingTasks': '다가오는 태스크',
    'dashboard.noUpcomingTasks': '다가오는 태스크가 없습니다.',

    // Templates
    'templates.title': '템플릿 관리',
    'templates.categories': '카테고리',
    'templates.subcategories': '서브카테고리',
    'templates.taskTemplates': '태스크 템플릿',
    'templates.addCategory': '+ 카테고리 추가',
    'templates.addSubcategory': '+ 서브카테고리 추가',
    'templates.addTaskGroup': '+ 그룹 추가',
    'templates.addTask': '+ 태스크 추가',
    'templates.newCategory': '새 카테고리',
    'templates.editCategory': '카테고리 편집',
    'templates.newSubcategory': '새 서브카테고리',
    'templates.editSubcategory': '서브카테고리 편집',
    'templates.newTaskGroup': '새 태스크 그룹',
    'templates.editTaskGroup': '태스크 그룹 편집',
    'templates.newTask': '새 태스크',
    'templates.editTask': '태스크 편집',
    'templates.categoryName': '카테고리명',
    'templates.subcategoryName': '서브카테고리명',
    'templates.taskName': '태스크명',
    'templates.groupName': '그룹명',
    'templates.duration': '기간 (일)',
    'templates.sortOrder': '정렬 순서',
    'templates.color': '색상',
    'templates.owners': '담당자',
    'templates.dependencies': '선행 태스크',
    'templates.group': '그룹',
    'templates.selectCategory': '카테고리를 선택하세요',
    'templates.selectSubcategory': '서브카테고리를 선택하세요',
    'templates.noCategories': '카테고리가 없습니다.',
    'templates.noSubcategories': '서브카테고리가 없습니다.',
    'templates.noTasks': '태스크가 없습니다.',
    'templates.addNewOwner': '+ 새 담당자 추가',
    'templates.import': '가져오기',
    'templates.export': '내보내기',
    'templates.importSubcategory': '서브카테고리 가져오기',
    'templates.importTemplate': '템플릿 가져오기',
    'templates.subcategoryNameLabel': '서브카테고리 이름',
    'templates.descriptionOptional': '설명 (선택)',
    'templates.selectFile': '파일 선택 (Excel 또는 CSV)',
    'templates.fileFormatInfo': '📋 파일 형식 안내',
    'templates.requiredColumn': '필수 컬럼: 태스크명',
    'templates.optionalColumns': '선택 컬럼: 그룹, 설명, 기간(일), 담당자, 선행태스크',
    'templates.ownerDependencySeparator': '담당자/선행태스크는 쉼표로 구분',
    'templates.downloadSample': '📄 샘플 파일 다운로드',
    'templates.clearExisting': '기존 템플릿 삭제 후 가져오기',
    'templates.clearWarning': '⚠️ 이 옵션을 선택하면 현재 서브카테고리의 모든 템플릿이 삭제됩니다',
    'templates.importSuccess': '가져오기 완료!',
    'templates.tasksCount': '태스크',
    'templates.groupsCount': '그룹',
    'templates.importFailed': '가져오기 실패',
    'templates.subcategoryCreated': '서브카테고리 생성 및 가져오기 완료!',
    'templates.subcategoryLabel': '서브카테고리',
    'templates.selectCategoryFirst': '먼저 카테고리를 선택하세요',
    'templates.selectSubcategoryFirst': '먼저 서브카테고리를 선택하세요',
    'templates.subcategoryCount': '개 서브카테고리',
    'templates.taskCount': '개 태스크',
    'templates.projectsInUse': '개 프로젝트 사용 중 - 수정 불가',
    'templates.noDescription': '설명 없음',
    'templates.days': '일',
    'templates.noGroup': '그룹 없음',
    'templates.noTasksInGroup': '이 그룹에 태스크가 없습니다',
    'templates.addNewTask': '태스크 템플릿이 없습니다. 새 태스크를 추가하세요.',
    'templates.noTasksReadonly': '태스크 템플릿이 없습니다.',
    'templates.confirmDeleteCategory': '이 카테고리와 모든 하위 데이터가 삭제됩니다. 계속하시겠습니까?',
    'templates.confirmDeleteSubcategory': '이 서브카테고리와 모든 태스크 템플릿이 삭제됩니다. 계속하시겠습니까?',
    'templates.confirmDeleteTask': '이 태스크 템플릿을 삭제하시겠습니까?',
    'templates.confirmDeleteGroup': '이 그룹을 삭제하시겠습니까? (태스크는 그룹 없음으로 변경됩니다)',
    'templates.addFailed': '추가 실패',
    'templates.errorOccurred': '오류가 발생했습니다',
    'templates.newOwnerPlaceholder': '새 담당자 추가',
    'templates.taskNamePlaceholder': '예: 요구사항 분석',
    'templates.taskDescPlaceholder': '이 태스크에서 수행할 작업을 설명하세요',
    'templates.groupNamePlaceholder': '예: 기획 단계',
    'templates.groupDescPlaceholder': '이 그룹에 포함될 태스크들의 공통 특성',
    'templates.newSubcategoryPlaceholder': '예: 신규 프로젝트 템플릿',
    'templates.subcategoryDescPlaceholder': '이 템플릿에 대한 설명',
    'templates.defaultDuration': '기본 소요일',
    'templates.order': '순서',
    'templates.ownerLabel': '담당자 (Owner)',
    'templates.dependencyLabel': '선행 태스크 (Dependencies)',
    'templates.noDependencies': '선택 가능한 선행 태스크가 없습니다',
    'templates.addTaskFirst': '먼저 다른 태스크를 추가하세요',
    'templates.newGroup': '+ 새 그룹',
    'templates.taskGroup': '태스크 그룹',
    'templates.selectFilePlease': '파일을 선택해주세요',
    'templates.enterSubcategoryName': '서브카테고리 이름을 입력해주세요',

    // Projects
    'projects.title': '프로젝트',
    'projects.list': '프로젝트 목록',
    'projects.newProject': '+ 새 프로젝트',
    'projects.selectProject': '프로젝트를 선택하세요',
    'projects.selectProjectDesc': '왼쪽 목록에서 프로젝트를 선택하거나 새 프로젝트를 생성하세요.',
    'projects.noProjects': '프로젝트가 없습니다.',
    'projects.projectName': '프로젝트명',
    'projects.projectNumber': '프로젝트 번호',
    'projects.category': '카테고리',
    'projects.subcategory': '서브카테고리',
    'projects.customerName': '고객사명',
    'projects.customerCode': '고객 코드',
    'projects.startDate': '시작일',
    'projects.targetDate': '목표 완료일',
    'projects.members': '담당자',
    'projects.addMember': '담당자 추가',
    'projects.memberName': '이름',
    'projects.memberEmail': '이메일',
    'projects.affiliation': '소속',
    'projects.tasks': '태스크 목록',
    'projects.noTasks': '태스크가 없습니다.',
    'projects.plannedSchedule': '계획 일정',
    'projects.actualSchedule': '실제 일정',
    'projects.delay': '지연',
    'projects.delayed': '지연',
    'projects.onTime': '정상',
    'projects.daysRemaining': '일 남음',
    'projects.tasksCompleted': '태스크 완료',
    'projects.allStatus': '모든 상태',
    'projects.ganttChart': '간트 차트',
    'projects.start': '시작',
    'projects.end': '종료',

    // Gantt
    'gantt.title': '간트 차트',
    'gantt.selectProject': '프로젝트를 선택하세요',
    'gantt.selectProjectDesc': '위의 드롭다운에서 프로젝트를 선택하면 간트 차트가 표시됩니다.',
    'gantt.noTasks': '태스크가 없습니다.',
    'gantt.noTasksDesc': '이 프로젝트에는 아직 태스크가 없습니다.',
    'gantt.noTasksToShow': '표시할 태스크가 없습니다.',
    'gantt.showCompletedHint': '"완료된 태스크 표시"를 체크하여 모든 태스크를 확인하세요.',
    'gantt.showCompleted': '완료된 태스크 표시',
    'gantt.plannedSchedule': '계획 일정',
    'gantt.actualNormal': '실제 진행 (정상)',
    'gantt.inProgress': '진행 중',
    'gantt.delayed': '지연',
    'gantt.task': '태스크',
    'gantt.day': '일',
    'gantt.week': '주',

    // Form
    'form.required': '필수',
    'form.select': '선택하세요',
    'form.enterName': '이름을 입력하세요.',

    // Messages
    'msg.confirmDelete': '정말 삭제하시겠습니까?',
    'msg.confirmDeleteMember': '이 담당자를 삭제하시겠습니까?',
    'msg.saveFailed': '저장에 실패했습니다.',
    'msg.deleteFailed': '삭제에 실패했습니다.',
    'msg.loadFailed': '데이터를 불러오는데 실패했습니다.',

    // Authentication
    'auth.login': '로그인',
    'auth.register': '회원가입',
    'auth.logout': '로그아웃',
    'auth.email': '이메일',
    'auth.password': '비밀번호',
    'auth.confirmPassword': '비밀번호 확인',
    'auth.name': '이름',
    'auth.loginBtn': '로그인',
    'auth.registerBtn': '회원가입',
    'auth.noAccount': '계정이 없으신가요?',
    'auth.hasAccount': '이미 계정이 있으신가요?',
    'auth.registerLink': '회원가입',
    'auth.loginLink': '로그인',
    'auth.loginError': '로그인에 실패했습니다.',
    'auth.registerError': '회원가입에 실패했습니다.',
    'auth.networkError': '네트워크 오류가 발생했습니다.',
    'auth.passwordMismatch': '비밀번호가 일치하지 않습니다.',
    'auth.passwordTooShort': '비밀번호는 최소 6자 이상이어야 합니다.',
    'auth.passwordRequirement': '최소 6자 이상',
    'auth.registerSuccess': '회원가입이 완료되었습니다. 로그인 페이지로 이동합니다.',

    // User Management
    'users.title': '사용자 관리',
    'users.list': '사용자 목록',
    'users.role': '역할',
    'users.roleAdmin': '관리자',
    'users.roleManager': '프로젝트 매니저',
    'users.roleViewer': '뷰어',
    'users.active': '활성',
    'users.inactive': '비활성',
    'users.editUser': '사용자 편집',
    'users.permissions': '권한 관리',
    'users.addPermission': '권한 추가',
    'users.permissionEdit': '수정 권한',
    'users.permissionView': '조회 권한',
    'users.noPermission': '접근 권한이 없습니다.',
    'users.welcome': '환영합니다',
  },

  en: {
    // Navigation
    'nav.dashboard': 'Dashboard',
    'nav.templates': 'Templates',
    'nav.projects': 'Projects',
    'nav.gantt': 'Gantt Chart',

    // Common
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.add': 'Add',
    'common.close': 'Close',
    'common.search': 'Search',
    'common.filter': 'Filter',
    'common.status': 'Status',
    'common.name': 'Name',
    'common.description': 'Description',
    'common.actions': 'Actions',
    'common.yes': 'Yes',
    'common.no': 'No',
    'common.confirm': 'Confirm',
    'common.loading': 'Loading...',
    'common.noData': 'No data available.',

    // Status
    'status.active': 'Active',
    'status.completed': 'Completed',
    'status.on_hold': 'On Hold',
    'status.cancelled': 'Cancelled',
    'status.pending': 'Pending',
    'status.in_progress': 'In Progress',
    'status.skipped': 'Skipped',

    // Dashboard
    'dashboard.title': 'Dashboard',
    'dashboard.totalProjects': 'Total Projects',
    'dashboard.activeProjects': 'Active',
    'dashboard.delayedProjects': 'Delayed Projects',
    'dashboard.delayedTasks': 'Delayed Tasks',
    'dashboard.noDelayedTasks': 'No delayed tasks.',
    'dashboard.upcomingTasks': 'Upcoming Tasks',
    'dashboard.noUpcomingTasks': 'No upcoming tasks.',

    // Templates
    'templates.title': 'Template Management',
    'templates.categories': 'Categories',
    'templates.subcategories': 'Subcategories',
    'templates.taskTemplates': 'Task Templates',
    'templates.addCategory': '+ Add Category',
    'templates.addSubcategory': '+ Add Subcategory',
    'templates.addTaskGroup': '+ Add Group',
    'templates.addTask': '+ Add Task',
    'templates.newCategory': 'New Category',
    'templates.editCategory': 'Edit Category',
    'templates.newSubcategory': 'New Subcategory',
    'templates.editSubcategory': 'Edit Subcategory',
    'templates.newTaskGroup': 'New Task Group',
    'templates.editTaskGroup': 'Edit Task Group',
    'templates.newTask': 'New Task',
    'templates.editTask': 'Edit Task',
    'templates.categoryName': 'Category Name',
    'templates.subcategoryName': 'Subcategory Name',
    'templates.taskName': 'Task Name',
    'templates.groupName': 'Group Name',
    'templates.duration': 'Duration (days)',
    'templates.sortOrder': 'Sort Order',
    'templates.color': 'Color',
    'templates.owners': 'Owners',
    'templates.dependencies': 'Dependencies',
    'templates.group': 'Group',
    'templates.selectCategory': 'Select a category',
    'templates.selectSubcategory': 'Select a subcategory',
    'templates.noCategories': 'No categories.',
    'templates.noSubcategories': 'No subcategories.',
    'templates.noTasks': 'No tasks.',
    'templates.addNewOwner': '+ Add New Owner',
    'templates.import': 'Import',
    'templates.export': 'Export',
    'templates.importSubcategory': 'Import Subcategory',
    'templates.importTemplate': 'Import Template',
    'templates.subcategoryNameLabel': 'Subcategory Name',
    'templates.descriptionOptional': 'Description (Optional)',
    'templates.selectFile': 'Select File (Excel or CSV)',
    'templates.fileFormatInfo': '📋 File Format Guide',
    'templates.requiredColumn': 'Required column: Task Name',
    'templates.optionalColumns': 'Optional columns: Group, Description, Duration (days), Owner, Dependencies',
    'templates.ownerDependencySeparator': 'Separate owners/dependencies with commas',
    'templates.downloadSample': '📄 Download Sample File',
    'templates.clearExisting': 'Delete existing templates before import',
    'templates.clearWarning': '⚠️ This will delete all templates in the current subcategory',
    'templates.importSuccess': 'Import completed!',
    'templates.tasksCount': 'Tasks',
    'templates.groupsCount': 'Groups',
    'templates.importFailed': 'Import failed',
    'templates.subcategoryCreated': 'Subcategory created and import completed!',
    'templates.subcategoryLabel': 'Subcategory',
    'templates.selectCategoryFirst': 'Please select a category first',
    'templates.selectSubcategoryFirst': 'Please select a subcategory first',
    'templates.subcategoryCount': ' subcategories',
    'templates.taskCount': ' tasks',
    'templates.projectsInUse': ' projects in use - read only',
    'templates.noDescription': 'No description',
    'templates.days': ' days',
    'templates.noGroup': 'No Group',
    'templates.noTasksInGroup': 'No tasks in this group',
    'templates.addNewTask': 'No task templates. Add a new task.',
    'templates.noTasksReadonly': 'No task templates.',
    'templates.confirmDeleteCategory': 'This category and all data will be deleted. Continue?',
    'templates.confirmDeleteSubcategory': 'This subcategory and all task templates will be deleted. Continue?',
    'templates.confirmDeleteTask': 'Delete this task template?',
    'templates.confirmDeleteGroup': 'Delete this group? (Tasks will be moved to No Group)',
    'templates.addFailed': 'Failed to add',
    'templates.errorOccurred': 'An error occurred',
    'templates.newOwnerPlaceholder': 'Add new owner',
    'templates.taskNamePlaceholder': 'e.g., Requirements Analysis',
    'templates.taskDescPlaceholder': 'Describe the work to be done in this task',
    'templates.groupNamePlaceholder': 'e.g., Planning Phase',
    'templates.groupDescPlaceholder': 'Common characteristics of tasks in this group',
    'templates.newSubcategoryPlaceholder': 'e.g., New Project Template',
    'templates.subcategoryDescPlaceholder': 'Description for this template',
    'templates.defaultDuration': 'Default Duration',
    'templates.order': 'Order',
    'templates.ownerLabel': 'Owner',
    'templates.dependencyLabel': 'Dependencies',
    'templates.noDependencies': 'No available dependencies',
    'templates.addTaskFirst': 'Add other tasks first',
    'templates.newGroup': '+ New Group',
    'templates.taskGroup': 'Task Group',
    'templates.selectFilePlease': 'Please select a file',
    'templates.enterSubcategoryName': 'Please enter subcategory name',

    // Projects
    'projects.title': 'Projects',
    'projects.list': 'Project List',
    'projects.newProject': '+ New Project',
    'projects.selectProject': 'Select a Project',
    'projects.selectProjectDesc': 'Select a project from the list or create a new one.',
    'projects.noProjects': 'No projects.',
    'projects.projectName': 'Project Name',
    'projects.projectNumber': 'Project Number',
    'projects.category': 'Category',
    'projects.subcategory': 'Subcategory',
    'projects.customerName': 'Customer Name',
    'projects.customerCode': 'Customer Code',
    'projects.startDate': 'Start Date',
    'projects.targetDate': 'Target Date',
    'projects.members': 'Members',
    'projects.addMember': 'Add Member',
    'projects.memberName': 'Name',
    'projects.memberEmail': 'Email',
    'projects.affiliation': 'Affiliation',
    'projects.tasks': 'Task List',
    'projects.noTasks': 'No tasks.',
    'projects.plannedSchedule': 'Planned',
    'projects.actualSchedule': 'Actual',
    'projects.delay': 'Delay',
    'projects.delayed': 'Delayed',
    'projects.onTime': 'On Time',
    'projects.daysRemaining': 'days left',
    'projects.tasksCompleted': 'tasks completed',
    'projects.allStatus': 'All Status',
    'projects.ganttChart': 'Gantt Chart',
    'projects.start': 'Start',
    'projects.end': 'End',

    // Gantt
    'gantt.title': 'Gantt Chart',
    'gantt.selectProject': 'Select a Project',
    'gantt.selectProjectDesc': 'Select a project from the dropdown to view the Gantt chart.',
    'gantt.noTasks': 'No Tasks',
    'gantt.noTasksDesc': 'This project has no tasks yet.',
    'gantt.noTasksToShow': 'No tasks to display.',
    'gantt.showCompletedHint': 'Check "Show completed tasks" to see all tasks.',
    'gantt.showCompleted': 'Show completed tasks',
    'gantt.plannedSchedule': 'Planned',
    'gantt.actualNormal': 'Actual (On Time)',
    'gantt.inProgress': 'In Progress',
    'gantt.delayed': 'Delayed',
    'gantt.task': 'Task',
    'gantt.day': 'Day',
    'gantt.week': 'Week',

    // Form
    'form.required': 'Required',
    'form.select': 'Select',
    'form.enterName': 'Please enter a name.',

    // Messages
    'msg.confirmDelete': 'Are you sure you want to delete?',
    'msg.confirmDeleteMember': 'Delete this member?',
    'msg.saveFailed': 'Failed to save.',
    'msg.deleteFailed': 'Failed to delete.',
    'msg.loadFailed': 'Failed to load data.',

    // Authentication
    'auth.login': 'Login',
    'auth.register': 'Register',
    'auth.logout': 'Logout',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.confirmPassword': 'Confirm Password',
    'auth.name': 'Name',
    'auth.loginBtn': 'Login',
    'auth.registerBtn': 'Register',
    'auth.noAccount': "Don't have an account?",
    'auth.hasAccount': 'Already have an account?',
    'auth.registerLink': 'Register',
    'auth.loginLink': 'Login',
    'auth.loginError': 'Login failed.',
    'auth.registerError': 'Registration failed.',
    'auth.networkError': 'Network error occurred.',
    'auth.passwordMismatch': 'Passwords do not match.',
    'auth.passwordTooShort': 'Password must be at least 6 characters.',
    'auth.passwordRequirement': 'At least 6 characters',
    'auth.registerSuccess': 'Registration successful. Redirecting to login...',

    // User Management
    'users.title': 'User Management',
    'users.list': 'User List',
    'users.role': 'Role',
    'users.roleAdmin': 'Admin',
    'users.roleManager': 'Project Manager',
    'users.roleViewer': 'Viewer',
    'users.active': 'Active',
    'users.inactive': 'Inactive',
    'users.editUser': 'Edit User',
    'users.permissions': 'Permissions',
    'users.addPermission': 'Add Permission',
    'users.permissionEdit': 'Edit Permission',
    'users.permissionView': 'View Permission',
    'users.noPermission': 'Access denied.',
    'users.welcome': 'Welcome',
  }
};

// Current language
let currentLang = localStorage.getItem('lang') || 'ko';

// Get translation
function t(key) {
  return translations[currentLang][key] || translations['ko'][key] || key;
}

// Set language
function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);
  applyTranslations();
  updateLanguageButton();

  // Trigger custom event for dynamic content
  window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang } }));
}

// Toggle language
function toggleLanguage() {
  setLanguage(currentLang === 'ko' ? 'en' : 'ko');
}

// Apply translations to elements with data-i18n attribute
function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (el.tagName === 'INPUT' && el.type !== 'button' && el.type !== 'submit') {
      el.placeholder = t(key);
    } else if (el.tagName === 'OPTION') {
      el.textContent = t(key);
    } else {
      el.textContent = t(key);
    }
  });

  // Update title attribute
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    el.title = t(key);
  });

  // Update page title
  const pageTitle = document.querySelector('title[data-i18n]');
  if (pageTitle) {
    pageTitle.textContent = t(pageTitle.getAttribute('data-i18n'));
  }
}

// Update language toggle button text
function updateLanguageButton() {
  const btn = document.getElementById('langToggle');
  if (btn) {
    btn.textContent = currentLang === 'ko' ? 'EN' : '한국어';
  }
}

// Create language toggle button
function createLanguageToggle() {
  const nav = document.querySelector('.nav-menu');
  if (nav && !document.getElementById('langToggle')) {
    const li = document.createElement('li');
    li.innerHTML = `<button id="langToggle" onclick="toggleLanguage()" class="lang-toggle">${currentLang === 'ko' ? 'EN' : '한국어'}</button>`;
    nav.appendChild(li);
  }
}

// Initialize i18n
function initI18n() {
  createLanguageToggle();
  applyTranslations();
}

// Auto-init when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initI18n);
} else {
  initI18n();
}
