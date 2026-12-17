import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Columns3,
  FileText,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  ListTodo,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

type ViewMode =
  | 'week'
  | 'day'
  | 'month'
  | 'homework'
  | 'exams'
  | 'schedule';
type DayModalTab = 'all' | 'add-homework' | 'add-topic';
type ThemeMode =
  | 'light'
  | 'dark'
  | 'cream-taupe'
  | 'sketch-blush'
  | 'pastel-floral'
  | 'spiral-notebook';
type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

type HomeworkItem = {
  id: string;
  date: string; // YYYY-MM-DD
  course: string;
  title: string;
  dueTime?: string;
  completed: boolean;
};

type TopicEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  course: string;
  topic: string;
  notes: string;
};

type ExamItem = {
  id: string;
  course: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
};

type ClassSlotItem = {
  id: string;
  day: WeekdayKey;
  course: string;
  timeRange?: string;
  roomOrNote?: string;
};

type ScheduleAttachment = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type CourseColorMap = Record<string, string>;

type ReminderAlert = {
  id: string;
  kind: 'exam' | 'homework';
  course: string;
  title: string;
  targetDate: string;
  targetTime?: string;
  triggerLabel: string;
};

type ThemePresetOption = {
  id: ThemeMode;
  label: string;
  subtitle: string;
  group: 'system' | 'custom';
  swatches: [string, string, string];
};

const STORAGE_KEY_HOMEWORK = 'akademik_ajanda_homeworks_v5';
const STORAGE_KEY_TOPICS = 'akademik_ajanda_topics_v5';
const STORAGE_KEY_EXAMS = 'akademik_ajanda_exams_v5';
const STORAGE_KEY_COURSE_COLORS = 'akademik_ajanda_course_colors_v5';
const STORAGE_KEY_NOTIFIED = 'akademik_ajanda_notified_v5';
const STORAGE_KEY_THEME = 'akademik_ajanda_theme_v2';
const STORAGE_KEY_SCHEDULE_SLOTS = 'akademik_ajanda_schedule_slots_v1';
const STORAGE_KEY_SCHEDULE_FILE = 'akademik_ajanda_schedule_file_v1';

const VALID_THEMES: ThemeMode[] = [
  'light',
  'dark',
  'cream-taupe',
  'sketch-blush',
  'pastel-floral',
  'spiral-notebook',
];

const THEME_OPTIONS: ThemePresetOption[] = [
  {
    id: 'light',
    label: 'Açık',
    subtitle: 'Klasik ferah görünüm',
    group: 'system',
    swatches: ['#f4f6fa', '#ffffff', '#2563eb'],
  },
  {
    id: 'dark',
    label: 'Koyu',
    subtitle: 'Gece uyumlu koyu ton',
    group: 'system',
    swatches: ['#0b1120', '#111827', '#3b82f6'],
  },
  {
    id: 'cream-taupe',
    label: 'Krem & Toz Kahve',
    subtitle: 'Sıcak krem ve pudra kahve',
    group: 'custom',
    swatches: ['#f6efe8', '#fffaf4', '#9c7a69'],
  },
  {
    id: 'sketch-blush',
    label: 'Eskiz & Pudra Kağıt',
    subtitle: 'Pudra pembe ve çizgili kağıt',
    group: 'custom',
    swatches: ['#f7e6e4', '#fffdfb', '#c07a7c'],
  },
  {
    id: 'pastel-floral',
    label: 'Pastel Mavi & Çiçek',
    subtitle: 'Gökyüzü mavisi ve tatlı pembe',
    group: 'custom',
    swatches: ['#eaf3fc', '#ffffff', '#5b9bd5'],
  },
  {
    id: 'spiral-notebook',
    label: 'Spiralli Defter',
    subtitle: 'Defter yaprağı ve çelik gri',
    group: 'custom',
    swatches: ['#dfe6ec', '#fcfdfe', '#5c7285'],
  },
];

const WEEKDAYS: { key: WeekdayKey; short: string; label: string }[] = [
  { key: 'mon', short: 'Pzt', label: 'Pazartesi' },
  { key: 'tue', short: 'Sal', label: 'Salı' },
  { key: 'wed', short: 'Çar', label: 'Çarşamba' },
  { key: 'thu', short: 'Per', label: 'Perşembe' },
  { key: 'fri', short: 'Cum', label: 'Cuma' },
  { key: 'sat', short: 'Cmt', label: 'Cumartesi' },
  { key: 'sun', short: 'Paz', label: 'Pazar' },
];

const COLOR_PALETTE = [
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#4f46e5',
];

const MODAL_EXIT_DURATION_MS = 195;

function normalizeCourseKey(name: string): string {
  return name.trim().toLocaleLowerCase('tr-TR');
}

function pickFallbackColor(courseName: string): string {
  const key = normalizeCourseKey(courseName);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return COLOR_PALETTE[hash % COLOR_PALETTE.length];
}

function hexToSoftBg(hex: string, isDark = false): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return isDark ? 'rgba(96, 165, 250, 0.2)' : '#e0e7ff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${isDark ? 0.24 : 0.14})`;
}

function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseISODate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysISO(isoDate: string, deltaDays: number): string {
  const dt = parseISODate(isoDate);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateISO(dt);
}

function addMonthsISO(isoDate: string, deltaMonths: number): string {
  const dt = parseISODate(isoDate);
  const targetMonth = dt.getMonth() + deltaMonths;
  const firstOfTarget = new Date(dt.getFullYear(), targetMonth, 1);
  const lastDayOfTarget = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0
  ).getDate();
  const clampedDay = Math.min(dt.getDate(), lastDayOfTarget);
  return formatDateISO(
    new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), clampedDay)
  );
}

function buildTriggerDateTime(targetISO: string, daysBefore: number): Date {
  const triggerISO = addDaysISO(targetISO, -daysBefore);
  const dt = parseISODate(triggerISO);
  dt.setHours(13, 0, 0, 0);
  return dt;
}

function getWeekDatesISO(anchorISO: string): string[] {
  const dt = parseISODate(anchorISO);
  const dayOfWeek = dt.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(dt);
  monday.setDate(dt.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return formatDateISO(d);
  });
}

function getMonthGridDatesISO(anchorISO: string): {
  iso: string;
  inCurrentMonth: boolean;
}[] {
  const dt = parseISODate(anchorISO);
  const year = dt.getFullYear();
  const month = dt.getMonth();

  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
  const gridStart = new Date(year, month, 1 - startOffset);

  const lastDay = new Date(year, month + 1, 0);
  const endOffset = lastDay.getDay() === 0 ? 0 : 7 - lastDay.getDay();
  const totalCells = startOffset + lastDay.getDate() + endOffset;

  return Array.from({ length: totalCells }, (_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    return {
      iso: formatDateISO(d),
      inCurrentMonth: d.getMonth() === month && d.getFullYear() === year,
    };
  });
}

function formatDayShort(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString('tr-TR', {
    weekday: 'short',
  });
}

function formatDayNumber(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString('tr-TR', {
    day: 'numeric',
  });
}

function formatMonthYear(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric',
  });
}

function formatFullTurkishDate(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isSplashLeaving, setIsSplashLeaving] = useState<boolean>(false);
  const todayISO = useMemo(() => formatDateISO(now), [now]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME) as ThemeMode | null;
      if (saved && VALID_THEMES.includes(saved)) return saved;
      const legacy = localStorage.getItem('akademik_ajanda_theme_v1');
      return legacy === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const isDark = theme === 'dark';

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateISO(new Date())
  );
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isDrawerClosing, setIsDrawerClosing] = useState<boolean>(false);

  const [isDaySheetOpen, setIsDaySheetOpen] = useState<boolean>(false);
  const [isDaySheetClosing, setIsDaySheetClosing] = useState<boolean>(false);
  const [daySheetTab, setDaySheetTab] = useState<DayModalTab>('all');

  const [isRemindersOpen, setIsRemindersOpen] = useState<boolean>(false);
  const [isRemindersClosing, setIsRemindersClosing] = useState<boolean>(false);

  const [isAddClassOpen, setIsAddClassOpen] = useState<boolean>(false);
  const [classDay, setClassDay] = useState<WeekdayKey>('mon');
  const [classCourse, setClassCourse] = useState<string>('');
  const [classTimeRange, setClassTimeRange] = useState<string>('');
  const [classRoomOrNote, setClassRoomOrNote] = useState<string>('');

  const [scheduleSlots, setScheduleSlots] = useState<ClassSlotItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SCHEDULE_SLOTS);
      return saved ? (JSON.parse(saved) as ClassSlotItem[]) : [];
    } catch {
      return [];
    }
  });

  const [scheduleFile, setScheduleFile] = useState<ScheduleAttachment | null>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_SCHEDULE_FILE);
        return saved ? (JSON.parse(saved) as ScheduleAttachment) : null;
      } catch {
        return null;
      }
    }
  );
  const [scheduleError, setScheduleError] = useState<string>('');
  const [zoomScale, setZoomScale] = useState<number>(1);
  const scheduleFileInputRef = useRef<HTMLInputElement | null>(null);

  const closeTimersRef = useRef<number[]>([]);

  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const [courseColors, setCourseColors] = useState<CourseColorMap>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COURSE_COLORS);
      return saved ? (JSON.parse(saved) as CourseColorMap) : {};
    } catch {
      return {};
    }
  });

  const [homeworks, setHomeworks] = useState<HomeworkItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HOMEWORK);
      return saved ? (JSON.parse(saved) as HomeworkItem[]) : [];
    } catch {
      return [];
    }
  });

  const [topics, setTopics] = useState<TopicEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TOPICS);
      return saved ? (JSON.parse(saved) as TopicEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [exams, setExams] = useState<ExamItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_EXAMS);
      return saved ? (JSON.parse(saved) as ExamItem[]) : [];
    } catch {
      return [];
    }
  });

  const [topicCourse, setTopicCourse] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicNotes, setTopicNotes] = useState('');

  const [hwCourse, setHwCourse] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDueTime, setHwDueTime] = useState('');

  const [examCourse, setExamCourse] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(() => formatDateISO(new Date()));
  const [examTime, setExamTime] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  }, [theme]);

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => {
      setIsSplashLeaving(true);
    }, 1250);

    const hideTimer = window.setTimeout(() => {
      setShowSplash(false);
    }, 1680);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 20000);
    return () => {
      window.clearInterval(timer);
      closeTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_COURSE_COLORS, JSON.stringify(courseColors));
  }, [courseColors]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_HOMEWORK, JSON.stringify(homeworks));
  }, [homeworks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_TOPICS, JSON.stringify(topics));
  }, [topics]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_EXAMS, JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY_SCHEDULE_SLOTS,
      JSON.stringify(scheduleSlots)
    );
  }, [scheduleSlots]);

  useEffect(() => {
    try {
      if (scheduleFile) {
        localStorage.setItem(
          STORAGE_KEY_SCHEDULE_FILE,
          JSON.stringify(scheduleFile)
        );
      } else {
        localStorage.removeItem(STORAGE_KEY_SCHEDULE_FILE);
      }
    } catch {
      setScheduleError(
        'Dosya boyutu tarayıcı belleği sınırını aştı; daha küçük bir PDF veya görsel seç.'
      );
    }
  }, [scheduleFile]);

  function openDrawerAnimated() {
    setIsDrawerClosing(false);
    setIsDrawerOpen(true);
  }

  function closeDrawerAnimated(afterClose?: () => void) {
    if (!isDrawerOpen || isDrawerClosing) return;
    setIsDrawerClosing(true);
    const id = window.setTimeout(() => {
      setIsDrawerOpen(false);
      setIsDrawerClosing(false);
      afterClose?.();
    }, MODAL_EXIT_DURATION_MS);
    closeTimersRef.current.push(id);
  }

  function closeDaySheetAnimated(afterClose?: () => void) {
    if (!isDaySheetOpen || isDaySheetClosing) return;
    setIsDaySheetClosing(true);
    const id = window.setTimeout(() => {
      setIsDaySheetOpen(false);
      setIsDaySheetClosing(false);
      afterClose?.();
    }, MODAL_EXIT_DURATION_MS);
    closeTimersRef.current.push(id);
  }

  function closeRemindersAnimated(afterClose?: () => void) {
    if (!isRemindersOpen || isRemindersClosing) return;
    setIsRemindersClosing(true);
    const id = window.setTimeout(() => {
      setIsRemindersOpen(false);
      setIsRemindersClosing(false);
      afterClose?.();
    }, MODAL_EXIT_DURATION_MS);
    closeTimersRef.current.push(id);
  }

  function getCourseColor(courseName: string): string {
    const key = normalizeCourseKey(courseName);
    return courseColors[key] || pickFallbackColor(courseName);
  }

  function registerCourseColorIfNeeded(courseName: string) {
    const trimmed = courseName.trim();
    if (!trimmed) return;
    const key = normalizeCourseKey(trimmed);
    setCourseColors((prev) => {
      if (prev[key]) return prev;
      return { ...prev, [key]: pickFallbackColor(trimmed) };
    });
  }

  function handleAddClassSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!classCourse.trim()) return;
    registerCourseColorIfNeeded(classCourse);
    const item: ClassSlotItem = {
      id: crypto.randomUUID(),
      day: classDay,
      course: classCourse.trim(),
      timeRange: classTimeRange.trim() || undefined,
      roomOrNote: classRoomOrNote.trim() || undefined,
    };
    setScheduleSlots((prev) => [...prev, item]);
    setClassCourse('');
    setClassTimeRange('');
    setClassRoomOrNote('');
    setIsAddClassOpen(false);
  }

  function handleDeleteClassSlot(id: string) {
    setScheduleSlots((prev) => prev.filter((slot) => slot.id !== id));
  }

  function handleScheduleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');

    if (!isPdf && !isImage) {
      setScheduleError('Lütfen yalnızca PDF veya fotoğraf (PNG, JPG, WEBP) seç.');
      return;
    }

    setScheduleError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScheduleFile({
          name: file.name,
          mimeType: isPdf ? 'application/pdf' : file.type || 'image/jpeg',
          dataUrl: reader.result,
        });
        setZoomScale(1);
      }
    };
    reader.readAsDataURL(file);
  }

  function adjustZoom(delta: number) {
    setZoomScale((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.min(2.5, Math.max(0.5, next));
    });
  }

  const knownCourses = useMemo(() => {
    const map = new Map<string, { display: string; color: string }>();

    Object.entries(courseColors).forEach(([key, color]) => {
      const display = key.replace(/\b\w/g, (c) => c.toLocaleUpperCase('tr-TR'));
      map.set(key, { display, color });
    });

    const allNames = [
      ...homeworks.map((h) => h.course),
      ...topics.map((t) => t.course),
      ...exams.map((ex) => ex.course),
      ...scheduleSlots.map((s) => s.course),
    ];

    allNames.forEach((rawName) => {
      const trimmed = rawName.trim();
      if (!trimmed) return;
      const key = normalizeCourseKey(trimmed);
      if (!map.has(key)) {
        map.set(key, {
          display: trimmed,
          color: courseColors[key] || pickFallbackColor(trimmed),
        });
      } else {
        map.set(key, {
          display: trimmed,
          color: courseColors[key] || map.get(key)!.color,
        });
      }
    });

    return Array.from(map.entries()).map(([key, val]) => ({
      key,
      display: val.display,
      color: val.color,
    }));
  }, [courseColors, homeworks, topics, exams, scheduleSlots]);

  const activeReminders = useMemo<ReminderAlert[]>(() => {
    const alerts: ReminderAlert[] = [];

    exams.forEach((ex) => {
      if (ex.date < todayISO) return;
      const triggerAt = buildTriggerDateTime(ex.date, 3);
      if (now.getTime() >= triggerAt.getTime()) {
        const triggerISO = addDaysISO(ex.date, -3);
        alerts.push({
          id: `exam-${ex.id}`,
          kind: 'exam',
          course: ex.course,
          title: ex.title,
          targetDate: ex.date,
          targetTime: ex.time,
          triggerLabel: `3 gün önce 13:00 uyarısı (${formatFullTurkishDate(triggerISO)})`,
        });
      }
    });

    homeworks.forEach((hw) => {
      if (hw.completed || hw.date < todayISO) return;
      const triggerAt = buildTriggerDateTime(hw.date, 1);
      if (now.getTime() >= triggerAt.getTime()) {
        const triggerISO = addDaysISO(hw.date, -1);
        alerts.push({
          id: `hw-${hw.id}`,
          kind: 'homework',
          course: hw.course,
          title: hw.title,
          targetDate: hw.date,
          targetTime: hw.dueTime,
          triggerLabel: `1 gün önce 13:00 uyarısı (${formatFullTurkishDate(triggerISO)})`,
        });
      }
    });

    return alerts.sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  }, [exams, homeworks, now, todayISO]);

  useEffect(() => {
    if (
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted' ||
      activeReminders.length === 0
    ) {
      return;
    }

    let notifiedIds: string[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NOTIFIED);
      notifiedIds = raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      notifiedIds = [];
    }

    const newlyTriggered = activeReminders.filter(
      (item) => !notifiedIds.includes(item.id)
    );

    if (newlyTriggered.length > 0) {
      newlyTriggered.forEach((item) => {
        const prefix =
          item.kind === 'exam' ? 'Yaklaşan Sınav (3 Gün)' : 'Yaklaşan Ödev (Yarın)';
        new Notification(`${prefix}: ${item.course}`, {
          body: `${item.title} — ${formatFullTurkishDate(item.targetDate)}${
            item.targetTime ? ` (${item.targetTime})` : ''
          }`,
        });
      });

      const updated = [...notifiedIds, ...newlyTriggered.map((i) => i.id)];
      localStorage.setItem(STORAGE_KEY_NOTIFIED, JSON.stringify(updated));
    }
  }, [activeReminders]);

  async function requestBrowserNotificationPermission() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  }

  const weekDates = useMemo(() => getWeekDatesISO(selectedDate), [selectedDate]);
  const monthGrid = useMemo(
    () => getMonthGridDatesISO(selectedDate),
    [selectedDate]
  );

  const selectedDayTopics = useMemo(
    () => topics.filter((t) => t.date === selectedDate),
    [topics, selectedDate]
  );

  const selectedDayHomeworks = useMemo(
    () => homeworks.filter((h) => h.date === selectedDate),
    [homeworks, selectedDate]
  );

  const upcomingHomeworks = useMemo(() => {
    return [...homeworks]
      .filter((h) => h.date >= todayISO)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.dueTime || '23:59').localeCompare(b.dueTime || '23:59');
      });
  }, [homeworks, todayISO]);

  const pendingUpcomingHwCount = useMemo(
    () => upcomingHomeworks.filter((h) => !h.completed).length,
    [upcomingHomeworks]
  );

  const upcomingExams = useMemo(() => {
    return [...exams]
      .filter((ex) => ex.date >= todayISO)
      .sort((a, b) =>
        a.date === b.date
          ? (a.time || '').localeCompare(b.time || '')
          : a.date.localeCompare(b.date)
      );
  }, [exams, todayISO]);

  function stepPeriod(direction: -1 | 1) {
    if (viewMode === 'week') {
      setSelectedDate((prev) => addDaysISO(prev, 7 * direction));
    } else if (viewMode === 'day') {
      setSelectedDate((prev) => addDaysISO(prev, 1 * direction));
    } else {
      setSelectedDate((prev) => addMonthsISO(prev, 1 * direction));
    }
  }

  function openDayDetail(isoDate: string) {
    setSelectedDate(isoDate);
    setDaySheetTab('all');
    setIsDaySheetClosing(false);
    setIsDaySheetOpen(true);
  }

  function openQuickAdd() {
    if (viewMode === 'schedule') {
      setIsAddClassOpen(true);
      return;
    }
    setDaySheetTab('add-homework');
    setIsDaySheetClosing(false);
    setIsDaySheetOpen(true);
  }

  function handleAddTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!topicCourse.trim() || !topicTitle.trim()) return;

    registerCourseColorIfNeeded(topicCourse);
    const item: TopicEntry = {
      id: crypto.randomUUID(),
      date: selectedDate,
      course: topicCourse.trim(),
      topic: topicTitle.trim(),
      notes: topicNotes.trim(),
    };
    setTopics((prev) => [item, ...prev]);
    setTopicTitle('');
    setTopicNotes('');
    setDaySheetTab('all');
  }

  function handleAddHomework(e: React.FormEvent) {
    e.preventDefault();
    if (!hwCourse.trim() || !hwTitle.trim()) return;

    registerCourseColorIfNeeded(hwCourse);
    const item: HomeworkItem = {
      id: crypto.randomUUID(),
      date: selectedDate,
      course: hwCourse.trim(),
      title: hwTitle.trim(),
      dueTime: hwDueTime.trim() || undefined,
      completed: false,
    };
    setHomeworks((prev) => [item, ...prev]);
    setHwTitle('');
    setHwDueTime('');
    setDaySheetTab('all');
  }

  function handleAddExam(e: React.FormEvent) {
    e.preventDefault();
    if (!examCourse.trim() || !examTitle.trim() || !examDate) return;

    registerCourseColorIfNeeded(examCourse);
    const item: ExamItem = {
      id: crypto.randomUUID(),
      course: examCourse.trim(),
      title: examTitle.trim(),
      date: examDate,
      time: examTime.trim() || undefined,
    };
    setExams((prev) => [...prev, item]);
    setExamTitle('');
    setExamTime('');
  }

  function toggleHomework(id: string) {
    setHomeworks((prev) =>
      prev.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h))
    );
  }

  function deleteHomework(id: string) {
    setHomeworks((prev) => prev.filter((h) => h.id !== id));
  }

  function deleteTopic(id: string) {
    setTopics((prev) => prev.filter((t) => t.id !== id));
  }

  function deleteExam(id: string) {
    setExams((prev) => prev.filter((ex) => ex.id !== id));
  }

  const weekdayHeaders = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const isCalendarView =
    viewMode === 'week' || viewMode === 'day' || viewMode === 'month';

  return (
    <div className="ajanda-page" style={styles.page}>
      <style>{`
        html, :root {
          --bg: #f4f6fa;
          --surface: #ffffff;
          --surface-subtle: #f1f5f9;
          --surface-card-alt: #fcfdff;
          --surface-selected: #f9fbff;
          --card-bg-image: none;
          --card-bg-size: auto;
          --text: #0f172a;
          --text-muted: #64748b;
          --border: #e2e8f0;
          --accent: #2563eb;
          --accent-soft: rgba(37, 99, 235, 0.12);
          --success: #16a34a;
          --success-soft: rgba(22, 163, 74, 0.14);
          --warning: #d97706;
          --warning-soft: rgba(217, 119, 6, 0.14);
          --radius-lg: 18px;
          --shadow: 0 8px 24px rgba(15, 23, 42, 0.05);
          --safe-top: env(safe-area-inset-top, 0px);
          --safe-bottom: env(safe-area-inset-bottom, 0px);
          --safe-left: env(safe-area-inset-left, 0px);
          --safe-right: env(safe-area-inset-right, 0px);
          background-color: var(--bg);
          color: var(--text);
          color-scheme: light;
        }

        html[data-theme="dark"], :root[data-theme="dark"] {
          --bg: #0b1120;
          --surface: #111827;
          --surface-subtle: #1e293b;
          --surface-card-alt: #131c2e;
          --surface-selected: #172540;
          --card-bg-image: none;
          --text: #f8fafc;
          --text-muted: #94a3b8;
          --border: #243044;
          --accent: #3b82f6;
          --accent-soft: rgba(59, 130, 246, 0.2);
          --success: #22c55e;
          --success-soft: rgba(34, 197, 94, 0.2);
          --warning: #f59e0b;
          --warning-soft: rgba(245, 158, 11, 0.2);
          --shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
          background-color: #0b1120;
          color: #f8fafc;
          color-scheme: dark;
        }

        /* 1. Krem & Toz Kahve (IMG_5150) */
        html[data-theme="cream-taupe"], :root[data-theme="cream-taupe"] {
          --bg: #f5ede4;
          --surface: #fffbf6;
          --surface-subtle: #efe3d6;
          --surface-card-alt: #fdf8f2;
          --surface-selected: #f7ece0;
          --card-bg-image: linear-gradient(180deg, rgba(156, 122, 105, 0.08) 0%, rgba(255, 251, 246, 0) 48px);
          --card-bg-size: 100% 100%;
          --text: #3b2d26;
          --text-muted: #7d675c;
          --border: #dfcbb9;
          --accent: #9c7a69;
          --accent-soft: rgba(156, 122, 105, 0.16);
          --success: #558b6e;
          --success-soft: rgba(85, 139, 110, 0.16);
          --warning: #c07d3e;
          --warning-soft: rgba(192, 125, 62, 0.16);
          --shadow: 0 8px 22px rgba(92, 67, 53, 0.07);
          color-scheme: light;
        }

        /* 2. Eskiz & Pudra Kağıt (IMG_5151) */
        html[data-theme="sketch-blush"], :root[data-theme="sketch-blush"] {
          --bg: #f6e4e2;
          --surface: #fffdfc;
          --surface-subtle: #f3e2e0;
          --surface-card-alt: #fffafa;
          --surface-selected: #fceff0;
          --card-bg-image: repeating-linear-gradient(
            to bottom,
            transparent 0px,
            transparent 25px,
            rgba(192, 122, 124, 0.14) 25px,
            rgba(192, 122, 124, 0.14) 26px
          );
          --card-bg-size: 100% 26px;
          --text: #3a292b;
          --text-muted: #826468;
          --border: #e5c6c4;
          --accent: #b86f73;
          --accent-soft: rgba(184, 111, 115, 0.16);
          --success: #5e8c7a;
          --success-soft: rgba(94, 140, 122, 0.16);
          --warning: #c6844b;
          --warning-soft: rgba(198, 132, 75, 0.16);
          --shadow: 0 8px 22px rgba(122, 76, 80, 0.08);
          color-scheme: light;
        }

        /* 3. Pastel Mavi & Çiçek (IMG_5152) */
        html[data-theme="pastel-floral"], :root[data-theme="pastel-floral"] {
          --bg: #e7f1fb;
          --surface: #ffffff;
          --surface-subtle: #dfeefb;
          --surface-card-alt: #f8fbff;
          --surface-selected: #ebf4fe;
          --card-bg-image: repeating-linear-gradient(
            to bottom,
            transparent 0px,
            transparent 23px,
            rgba(123, 173, 219, 0.18) 23px,
            rgba(123, 173, 219, 0.18) 24px
          );
          --card-bg-size: 100% 24px;
          --text: #253b52;
          --text-muted: #627d98;
          --border: #c5dcf2;
          --accent: #528ec7;
          --accent-soft: rgba(82, 142, 199, 0.16);
          --success: #4f9d7c;
          --success-soft: rgba(79, 157, 124, 0.16);
          --warning: #d4829c;
          --warning-soft: rgba(212, 130, 156, 0.18);
          --shadow: 0 8px 22px rgba(68, 114, 158, 0.08);
          color-scheme: light;
        }

        /* 4. Spiralli Defter (IMG_5149) */
        html[data-theme="spiral-notebook"], :root[data-theme="spiral-notebook"] {
          --bg: #dde5ec;
          --surface: #fcfdfe;
          --surface-subtle: #e7eef4;
          --surface-card-alt: #f6f9fc;
          --surface-selected: #eaf2f8;
          --card-bg-image: repeating-linear-gradient(
            to bottom,
            transparent 0px,
            transparent 23px,
            rgba(92, 114, 133, 0.15) 23px,
            rgba(92, 114, 133, 0.15) 24px
          );
          --card-bg-size: 100% 24px;
          --text: #1f2d3a;
          --text-muted: #5c7285;
          --border: #c4d1dc;
          --accent: #4f6d88;
          --accent-soft: rgba(79, 109, 136, 0.15);
          --success: #3e896d;
          --success-soft: rgba(62, 137, 109, 0.15);
          --warning: #b87a3d;
          --warning-soft: rgba(184, 122, 61, 0.16);
          --shadow: 0 8px 22px rgba(48, 69, 89, 0.08);
          color-scheme: light;
        }

        body {
          margin: 0;
          min-height: 100dvh;
          background: var(--bg);
          color: var(--text);
          transition: background-color 0.22s ease, color 0.22s ease;
        }

        .ajanda-splash {
          position: fixed;
          inset: 0;
          z-index: 120;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding-top: var(--safe-top);
          padding-bottom: var(--safe-bottom);
          background: var(--bg);
          transition: opacity 0.42s ease, transform 0.42s ease;
        }

        .ajanda-splash--exit {
          opacity: 0;
          transform: scale(1.03);
          pointer-events: none;
        }

        @keyframes softDrawerBackdropIn {
          from {
            opacity: 0;
            backdrop-filter: blur(0px);
          }
          to {
            opacity: 1;
            backdrop-filter: blur(4px);
          }
        }

        @keyframes softDrawerBackdropOut {
          from {
            opacity: 1;
            backdrop-filter: blur(4px);
          }
          to {
            opacity: 0;
            backdrop-filter: blur(0px);
          }
        }

        @keyframes softDrawerPanelIn {
          0% {
            opacity: 0;
            transform: translateX(34px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateX(0) scale(1);
          }
        }

        @keyframes softDrawerPanelOut {
          0% {
            opacity: 1;
            transform: translateX(0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translateX(28px) scale(0.985);
          }
        }

        @keyframes softDrawerItemStagger {
          from {
            opacity: 0;
            transform: translateY(7px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .ajanda-cal-trio {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          background: var(--surface-subtle);
          padding: 3px;
          border-radius: 10px;
          border: 1px solid var(--border);
          flex-shrink: 0;
        }

        .ajanda-cal-trio-btn {
          position: relative;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          width: 30px;
          height: 30px;
          padding: 0;
          border: none;
          border-radius: 7px;
          background: transparent;
          color: var(--text-muted);
          cursor: pointer;
          transition: background-color 0.18s ease, color 0.18s ease, transform 0.15s ease;
        }

        .ajanda-cal-trio-btn:active {
          transform: scale(0.94);
        }

        .ajanda-cal-trio-btn--active {
          background: var(--surface);
          color: var(--accent);
          box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14);
        }

        .ajanda-cal-mini-mark {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 1.5px;
          line-height: 1;
        }

        .ajanda-mini-dot {
          width: 3.5px;
          height: 3.5px;
          border-radius: 999px;
          background: currentColor;
        }

        .ajanda-mini-bar {
          width: 9px;
          height: 2px;
          border-radius: 999px;
          background: currentColor;
        }

        .ajanda-mini-grid {
          display: grid;
          grid-template-columns: repeat(2, 3px);
          gap: 1.5px;
        }

        .ajanda-mini-grid span {
          width: 3px;
          height: 3px;
          border-radius: 1px;
          background: currentColor;
        }

        .ajanda-secondary-strip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 10px;
          border-top: 1px solid var(--border);
          width: 100%;
        }

        .ajanda-secondary-left {
          display: flex;
          align-items: center;
          gap: 6px;
          overflow-x: auto;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 2px;
        }

        .ajanda-secondary-left::-webkit-scrollbar {
          display: none;
        }

        .ajanda-secondary-right {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .ajanda-drawer-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.42);
          backdrop-filter: blur(4px);
          z-index: 60;
          display: flex;
          justify-content: flex-end;
          padding-top: calc(var(--safe-top) + 6px);
          padding-bottom: calc(var(--safe-bottom) + 6px);
          padding-right: calc(var(--safe-right) + 6px);
          box-sizing: border-box;
          animation: softDrawerBackdropIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: opacity;
        }

        .ajanda-drawer-backdrop--closing {
          animation: softDrawerBackdropOut 0.19s ease forwards;
        }

        .ajanda-drawer-panel {
          width: min(356px, calc(92vw - var(--safe-left) - var(--safe-right)));
          height: 100%;
          background: var(--surface);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: calc(16px + var(--safe-top) * 0.25) 16px calc(18px + var(--safe-bottom) * 0.5);
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 14px;
          box-shadow: -14px 0 36px rgba(15, 23, 42, 0.18);
          overflow-y: auto;
          animation: softDrawerPanelIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }

        .ajanda-drawer-panel--closing {
          animation: softDrawerPanelOut 0.19s cubic-bezier(0.4, 0, 1, 1) forwards;
        }

        .ajanda-drawer-stagger {
          animation: softDrawerItemStagger 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .ajanda-drawer-stagger--1 {
          animation-delay: 0.04s;
        }

        .ajanda-drawer-stagger--2 {
          animation-delay: 0.08s;
        }

        .ajanda-drawer-stagger--3 {
          animation-delay: 0.12s;
        }

        .ajanda-drawer-nav-item {
          transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.18s ease,
            border-color 0.18s ease,
            color 0.18s ease,
            box-shadow 0.18s ease;
        }

        .ajanda-drawer-nav-item:hover {
          transform: translateX(-2px);
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
        }

        .ajanda-drawer-nav-item:active {
          transform: scale(0.985);
        }

        .ajanda-theme-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }

        .ajanda-theme-card {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 9px;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          text-align: left;
          cursor: pointer;
          transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
        }

        .ajanda-theme-card:hover {
          transform: translateY(-1px);
          border-color: var(--accent);
        }

        .ajanda-theme-card--active {
          border: 2px solid var(--accent);
          background: var(--surface-selected);
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
        }

        @media (prefers-reduced-motion: reduce) {
          .ajanda-drawer-backdrop,
          .ajanda-drawer-backdrop--closing,
          .ajanda-drawer-panel,
          .ajanda-drawer-panel--closing,
          .ajanda-drawer-stagger {
            animation: none !important;
          }
        }

        .ajanda-schedule-days-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 10px;
        }

        /* Bilgisayarda (900px ve üzeri): sadece simge modu kapalı, normal görünüm aktif */
        @media (min-width: 900px) {
          .ajanda-cal-trio {
            display: none !important;
          }

          .ajanda-secondary-strip {
            width: auto;
            padding-top: 0;
            border-top: none;
          }

          .ajanda-page {
            max-width: none !important;
            width: 100%;
            padding: 20px 28px 56px !important;
            box-sizing: border-box;
          }

          .ajanda-week-grid {
            grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
            gap: 14px !important;
          }

          .ajanda-schedule-days-grid {
            grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
            gap: 12px !important;
          }

          .ajanda-day-card {
            min-height: clamp(320px, 54vh, 520px) !important;
            padding: 16px !important;
            border-radius: 18px !important;
          }

          .ajanda-month-cell {
            min-height: 118px !important;
            padding: 10px !important;
          }
        }

        /* Telefonda / dar ekranda (899px ve altı): klasik metinli buton gizli, sadece simgeler görünür */
        @media (max-width: 899px) {
          .ajanda-desktop-cal-segs {
            display: none !important;
          }
        }
      `}</style>

      {showSplash && (
        <div
          className={`ajanda-splash ${
            isSplashLeaving ? 'ajanda-splash--exit' : ''
          }`}
          aria-hidden="true"
        >
          <div className="ajanda-vortex-stage">
            <div className="ajanda-vortex-ring" />
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              className="ajanda-vortex-logo"
            />
          </div>
          <div className="ajanda-brand-stack">
            <span className="ajanda-brand-word ajanda-brand-word--first">
              mental
            </span>
            <span className="ajanda-brand-word ajanda-brand-word--second">
              design
            </span>
          </div>
        </div>
      )}

      {/* ÜST TAKVİM & GÖRÜNÜM ÇUBUĞU */}
      <header style={styles.topBar}>
        <div style={styles.topRow}>
          <div style={styles.topLeft}>
            <span style={styles.monthLabel}>
              {viewMode === 'schedule'
                ? 'Ders Programı'
                : formatMonthYear(selectedDate)}
            </span>
            {isCalendarView && (
              <div style={styles.navRow}>
                <button
                  type="button"
                  onClick={() => stepPeriod(-1)}
                  className="ajanda-btn-soft"
                  style={styles.iconActionBtn}
                  aria-label="Önceki"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayISO)}
                  className="ajanda-btn-soft"
                  style={styles.todayBtn}
                >
                  Bugün
                </button>
                <button
                  type="button"
                  onClick={() => stepPeriod(1)}
                  className="ajanda-btn-soft"
                  style={styles.iconActionBtn}
                  aria-label="Sonraki"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>

          <div style={styles.topRight}>
            {/* SADECE TELEFONDA: SOLDA GÜNLÜK · ORTADA HAFTALIK · SAĞDA AYLIK SİMGELER */}
            <div
              className="ajanda-cal-trio"
              role="group"
              aria-label="Takvim görünümü"
            >
              <button
                type="button"
                onClick={() => setViewMode('day')}
                aria-label="Günlük"
                title="Günlük"
                className={`ajanda-cal-trio-btn ${
                  viewMode === 'day' ? 'ajanda-cal-trio-btn--active' : ''
                }`}
              >
                <Square size={12} strokeWidth={2.3} />
                <span className="ajanda-cal-mini-mark" aria-hidden="true">
                  <span className="ajanda-mini-dot" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('week')}
                aria-label="Haftalık"
                title="Haftalık"
                className={`ajanda-cal-trio-btn ${
                  viewMode === 'week' ? 'ajanda-cal-trio-btn--active' : ''
                }`}
              >
                <Columns3 size={12} strokeWidth={2.3} />
                <span className="ajanda-cal-mini-mark" aria-hidden="true">
                  <span className="ajanda-mini-bar" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('month')}
                aria-label="Aylık"
                title="Aylık"
                className={`ajanda-cal-trio-btn ${
                  viewMode === 'month' ? 'ajanda-cal-trio-btn--active' : ''
                }`}
              >
                <LayoutGrid size={12} strokeWidth={2.3} />
                <span className="ajanda-cal-mini-mark" aria-hidden="true">
                  <span className="ajanda-mini-grid">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                </span>
              </button>
            </div>

            {/* ÜST SAĞ KÖŞE + EKLE BUTONU */}
            <button
              type="button"
              onClick={openQuickAdd}
              className="ajanda-btn-soft"
              style={styles.plusBtn}
              aria-label={
                viewMode === 'schedule' ? 'Ders ekle' : 'Ödev veya konu ekle'
              }
              title={
                viewMode === 'schedule' ? 'Ders ekle' : 'Ödev veya konu ekle'
              }
            >
              <Plus size={19} />
            </button>

            {/* SAĞ ÜST 3 ÇİZGİ MENÜ */}
            <button
              type="button"
              onClick={openDrawerAnimated}
              className="ajanda-btn-soft"
              style={styles.menuBtn}
              aria-label="Menü"
              title="Menü"
            >
              <Menu size={19} />
            </button>
          </div>
        </div>

        {/* İKİNCİ SADE ŞERİT: LİSTELER, HATIRLATMA VE TARİH */}
        <div className="ajanda-secondary-strip">
          <div className="ajanda-secondary-left">
            <div style={styles.segmented} role="group" aria-label="Görünüm modu">
              <span
                className="ajanda-desktop-cal-segs"
                style={{ display: 'inline-flex', gap: 2 }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('week')}
                  className="ajanda-btn-soft"
                  style={{
                    ...styles.segBtn,
                    ...(viewMode === 'week' ? styles.segBtnActive : {}),
                  }}
                >
                  <Columns3 size={14} />
                  Haftalık
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('day')}
                  className="ajanda-btn-soft"
                  style={{
                    ...styles.segBtn,
                    ...(viewMode === 'day' ? styles.segBtnActive : {}),
                  }}
                >
                  <Square size={14} />
                  Günlük
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('month')}
                  className="ajanda-btn-soft"
                  style={{
                    ...styles.segBtn,
                    ...(viewMode === 'month' ? styles.segBtnActive : {}),
                  }}
                >
                  <LayoutGrid size={14} />
                  Aylık
                </button>
              </span>
              <button
                type="button"
                onClick={() => setViewMode('homework')}
                className="ajanda-btn-soft"
                style={{
                  ...styles.segBtn,
                  ...(viewMode === 'homework' ? styles.segBtnActive : {}),
                }}
              >
                <ListTodo size={14} />
                Ödevler ({pendingUpcomingHwCount})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('exams')}
                className="ajanda-btn-soft"
                style={{
                  ...styles.segBtn,
                  ...(viewMode === 'exams' ? styles.segBtnActive : {}),
                }}
              >
                <GraduationCap size={14} />
                Sınavlar ({upcomingExams.length})
              </button>
            </div>

            {/* SORU İŞARETİ (?) HATIRLATMA & BİLDİRİM SEKMESİ BUTONU */}
            <button
              type="button"
              onClick={() => {
                setIsRemindersClosing(false);
                setIsRemindersOpen(true);
              }}
              className="ajanda-btn-soft"
              style={{
                ...styles.reminderBtn,
                ...(activeReminders.length > 0 ? styles.reminderBtnAlert : {}),
              }}
              aria-label="Hatırlatmalar ve bildirimler"
              title="Hatırlatmalar ve bildirimler"
            >
              <HelpCircle size={17} />
              {activeReminders.length > 0 && (
                <span style={styles.reminderBadge}>{activeReminders.length}</span>
              )}
            </button>
          </div>

          <div className="ajanda-secondary-right">
            <label style={styles.datePicker}>
              <CalendarDays size={15} color="var(--accent)" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={styles.dateInput}
                aria-label="Tarih seç"
              />
            </label>
          </div>
        </div>
      </header>

      {/* SAĞ ÜST 3 ÇİZGİ MENÜ ÇEKMECESİ */}
      {isDrawerOpen && (
        <div
          className={`ajanda-drawer-backdrop ${
            isDrawerClosing ? 'ajanda-drawer-backdrop--closing' : ''
          }`}
          onClick={() => closeDrawerAnimated()}
          role="presentation"
        >
          <aside
            className={`ajanda-drawer-panel ${
              isDrawerClosing ? 'ajanda-drawer-panel--closing' : ''
            }`}
            onClick={(e) => e.stopPropagation()}
            aria-label="Menü ve ayarlar"
          >
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalEyebrow}>Menü</span>
                <h2 style={styles.modalTitle}>Ayarlar &amp; Temalar</h2>
              </div>
              <button
                type="button"
                onClick={() => closeDrawerAnimated()}
                className="ajanda-btn-soft"
                style={styles.closeBtn}
                aria-label="Menüyü kapat"
              >
                <X size={18} />
              </button>
            </div>

            {/* TEMALAR BÖLÜMÜ (3 ÇİZGİ MENÜ İÇERİSİNDE) */}
            <div
              className="ajanda-drawer-stagger ajanda-drawer-stagger--1"
              style={styles.drawerSection}
            >
              <div style={styles.drawerSectionHeader}>
                <span style={styles.drawerSectionLabel}>Temalar</span>
                <span style={styles.drawerThemeActiveBadge}>
                  {THEME_OPTIONS.find((t) => t.id === theme)?.label}
                </span>
              </div>

              <div style={styles.drawerSubGroupLabel}>Mevcut Temalar</div>
              <div className="ajanda-theme-grid">
                {THEME_OPTIONS.filter((t) => t.group === 'system').map((item) => {
                  const active = theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={`ajanda-theme-card ${
                        active ? 'ajanda-theme-card--active' : ''
                      }`}
                    >
                      <div style={styles.themeCardTop}>
                        <span style={styles.themeCardIcon}>
                          {item.id === 'dark' ? (
                            <Moon size={14} />
                          ) : (
                            <Sun size={14} />
                          )}
                        </span>
                        <div style={styles.swatchMiniRow}>
                          {item.swatches.map((hex, i) => (
                            <span
                              key={i}
                              style={{
                                ...styles.swatchMiniDot,
                                background: hex,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <div style={styles.themeCardTitle}>{item.label}</div>
                      <div style={styles.themeCardSub}>{item.subtitle}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ ...styles.drawerSubGroupLabel, marginTop: 4 }}>
                <Sparkles size={12} style={{ verticalAlign: '-1px' }} /> Özel
                Temalar
              </div>
              <div className="ajanda-theme-grid">
                {THEME_OPTIONS.filter((t) => t.group === 'custom').map((item) => {
                  const active = theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={`ajanda-theme-card ${
                        active ? 'ajanda-theme-card--active' : ''
                      }`}
                    >
                      <div style={styles.themeCardTop}>
                        <div style={styles.swatchMiniRow}>
                          {item.swatches.map((hex, i) => (
                            <span
                              key={i}
                              style={{
                                ...styles.swatchMiniDot,
                                background: hex,
                              }}
                            />
                          ))}
                        </div>
                        {active && (
                          <span style={styles.themeActiveTag}>Seçili</span>
                        )}
                      </div>
                      <div style={styles.themeCardTitle}>{item.label}</div>
                      <div style={styles.themeCardSub}>{item.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SAYFALAR KISMI */}
            <div
              className="ajanda-drawer-stagger ajanda-drawer-stagger--2"
              style={styles.drawerSection}
            >
              <span style={styles.drawerSectionLabel}>Sayfalar</span>
              <button
                type="button"
                onClick={() => {
                  closeDrawerAnimated(() => {
                    setViewMode('schedule');
                  });
                }}
                className="ajanda-drawer-nav-item"
                style={{
                  ...styles.drawerNavBtn,
                  ...(viewMode === 'schedule' ? styles.drawerNavBtnActive : {}),
                }}
              >
                <Calendar size={17} />
                <span style={{ flex: 1, textAlign: 'left' }}>Ders Programı</span>
                <span style={styles.drawerCountPill}>
                  {scheduleSlots.length} ders
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  closeDrawerAnimated(() => {
                    setViewMode('week');
                  });
                }}
                className="ajanda-drawer-nav-item"
                style={{
                  ...styles.drawerNavBtn,
                  ...(viewMode === 'week' ? styles.drawerNavBtnActive : {}),
                }}
              >
                <Columns3 size={17} />
                <span style={{ flex: 1, textAlign: 'left' }}>
                  Haftalık Ajanda
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* DERS PROGRAMI GÖRÜNÜMÜ */}
      {viewMode === 'schedule' && (
        <main
          key="view-schedule"
          className="ajanda-view-enter"
          style={styles.sectionPanel}
        >
          <div style={styles.panelHeader}>
            <div>
              <span style={styles.panelEyebrow}>Haftalık Plan</span>
              <h1 style={styles.panelTitle}>Ders Programı</h1>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <input
                ref={scheduleFileInputRef}
                type="file"
                accept="application/pdf,image/*"
                onChange={handleScheduleFileChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                onClick={() => scheduleFileInputRef.current?.click()}
                className="ajanda-btn-soft"
                style={styles.secondaryActionBtn}
              >
                <Upload size={15} />
                PDF veya Fotoğraf Yükle
              </button>
              <button
                type="button"
                onClick={() => setIsAddClassOpen((prev) => !prev)}
                className="ajanda-btn-soft"
                style={styles.panelAddBtn}
              >
                <Plus size={16} />
                Ders Ekle
              </button>
            </div>
          </div>

          {scheduleError && <p style={styles.errorBanner}>{scheduleError}</p>}

          {/* + DERS EKLEME FORMU */}
          {isAddClassOpen && (
            <form onSubmit={handleAddClassSlot} style={styles.inlineExamForm}>
              <div style={styles.fourInputGrid}>
                <select
                  value={classDay}
                  onChange={(e) => setClassDay(e.target.value as WeekdayKey)}
                  style={styles.input}
                  aria-label="Gün seç"
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  list="known-courses-datalist"
                  placeholder="Ders adı (ör. Devre Analizi)"
                  value={classCourse}
                  onChange={(e) => setClassCourse(e.target.value)}
                  style={styles.input}
                  required
                />
                <input
                  type="text"
                  placeholder="Saat (ör. 09:00 - 11:50)"
                  value={classTimeRange}
                  onChange={(e) => setClassTimeRange(e.target.value)}
                  style={styles.input}
                />
                <input
                  type="text"
                  placeholder="Derslik / not (ör. B-204)"
                  value={classRoomOrNote}
                  onChange={(e) => setClassRoomOrNote(e.target.value)}
                  style={styles.input}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setIsAddClassOpen(false)}
                  className="ajanda-btn-soft"
                  style={styles.cancelSmallBtn}
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="ajanda-btn-soft"
                  style={styles.greenBtn}
                >
                  Programa Ekle
                </button>
              </div>
            </form>
          )}

          {/* HAFTANIN GÜNLERİ KARTLARI */}
          <div className="ajanda-schedule-days-grid">
            {WEEKDAYS.map((day) => {
              const slots = scheduleSlots.filter((s) => s.day === day.key);
              return (
                <div key={day.key} style={styles.scheduleDayCard}>
                  <div style={styles.scheduleDayHeader}>
                    <span style={styles.scheduleDayTitle}>{day.short}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setClassDay(day.key);
                        setIsAddClassOpen(true);
                      }}
                      className="ajanda-btn-soft"
                      style={styles.miniPlusBtn}
                      aria-label={`${day.label} ders ekle`}
                      title={`${day.label} ders ekle`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <div style={styles.scheduleDayList}>
                    {slots.length === 0 ? (
                      <span style={styles.scheduleEmptyText}>Ders yok</span>
                    ) : (
                      slots.map((slot) => {
                        const cColor = getCourseColor(slot.course);
                        return (
                          <div
                            key={slot.id}
                            style={{
                              ...styles.scheduleSlotPill,
                              background: hexToSoftBg(cColor, isDark),
                              borderLeft: `3px solid ${cColor}`,
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontWeight: 700,
                                  fontSize: 12,
                                  color: cColor,
                                }}
                              >
                                {slot.course}
                              </div>
                              {slot.timeRange && (
                                <div style={styles.scheduleMetaLine}>
                                  {slot.timeRange}
                                </div>
                              )}
                              {slot.roomOrNote && (
                                <div style={styles.scheduleMetaLine}>
                                  {slot.roomOrNote}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteClassSlot(slot.id)}
                              style={styles.slotDeleteBtn}
                              aria-label="Dersi sil"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* YÜKLENEN PDF VEYA FOTOĞRAF ÖNİZLEME + ZOOM KONTROLLERİ */}
          <div style={styles.attachmentBox}>
            <div style={styles.attachmentHeader}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minWidth: 0,
                }}
              >
                {scheduleFile?.mimeType === 'application/pdf' ? (
                  <FileText size={17} color="var(--accent)" />
                ) : (
                  <ImageIcon size={17} color="var(--accent)" />
                )}
                <span style={styles.attachmentTitle}>
                  {scheduleFile
                    ? scheduleFile.name
                    : 'Program PDF veya Fotoğrafı'}
                </span>
              </div>

              <div style={styles.zoomControls}>
                <button
                  type="button"
                  onClick={() => adjustZoom(-0.15)}
                  className="ajanda-btn-soft"
                  style={styles.zoomBtn}
                  aria-label="Uzaklaştır"
                  title="Zoom Out"
                  disabled={!scheduleFile}
                >
                  <ZoomOut size={15} />
                </button>
                <span style={styles.zoomPercent}>
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => adjustZoom(0.15)}
                  className="ajanda-btn-soft"
                  style={styles.zoomBtn}
                  aria-label="Yakınlaştır"
                  title="Zoom In"
                  disabled={!scheduleFile}
                >
                  <ZoomIn size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="ajanda-btn-soft"
                  style={styles.zoomBtn}
                  aria-label="Yakınlaştırmayı sıfırla"
                  title="Sıfırla"
                  disabled={!scheduleFile}
                >
                  <RotateCcw size={14} />
                </button>
                {scheduleFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleFile(null);
                      setZoomScale(1);
                    }}
                    className="ajanda-btn-soft"
                    style={styles.removeFileBtn}
                    aria-label="Dosyayı kaldır"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {!scheduleFile ? (
              <div style={styles.attachmentPlaceholder}>
                Henüz PDF veya fotoğraf eklenmedi. Üstteki{' '}
                <strong>PDF veya Fotoğraf Yükle</strong> butonuyla ders
                programını ekleyip yakınlaştırıp uzaklaştırabilirsin.
              </div>
            ) : (
              <div style={styles.viewerViewport}>
                <div
                  style={{
                    transform: `scale(${zoomScale})`,
                    transformOrigin: 'top center',
                    transition: 'transform 0.16s ease',
                    width: '100%',
                  }}
                >
                  {scheduleFile.mimeType === 'application/pdf' ? (
                    <iframe
                      src={scheduleFile.dataUrl}
                      title={scheduleFile.name}
                      style={styles.pdfFrame}
                    />
                  ) : (
                    <img
                      src={scheduleFile.dataUrl}
                      alt={scheduleFile.name}
                      style={styles.previewImg}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {/* HAFTALIK GÖRÜNÜM */}
      {viewMode === 'week' && (
        <main
          key={`week-${weekDates[0]}`}
          className="ajanda-view-enter ajanda-week-grid"
          style={styles.weekGrid}
        >
          {weekDates.map((iso, idx) => {
            const isSelected = iso === selectedDate;
            const isToday = iso === todayISO;
            const isSunday = idx === 6;
            const dayTopicList = topics.filter((t) => t.date === iso);
            const dayHwList = homeworks.filter((h) => h.date === iso);
            const dayExamList = exams.filter((ex) => ex.date === iso);
            const totalItems =
              dayTopicList.length + dayHwList.length + dayExamList.length;
            const hasAlertOnDay = activeReminders.some(
              (r) => r.targetDate === iso
            );

            return (
              <div
                key={iso}
                onClick={() => openDayDetail(iso)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openDayDetail(iso);
                }}
                className={`ajanda-interactive-card ajanda-day-card ${
                  isSunday ? 'week-day-sunday' : ''
                }`}
                style={{
                  ...styles.dayCard,
                  ...(isSelected ? styles.dayCardSelected : {}),
                }}
              >
                <div style={styles.dayCardHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={styles.dayName}>{formatDayShort(iso)}</span>
                    {hasAlertOnDay && (
                      <span
                        style={styles.dayAlertDot}
                        title="Yaklaşan hatırlatma var"
                      >
                        ?
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      ...styles.dayNumberCircle,
                      ...(isToday ? styles.dayNumberToday : {}),
                    }}
                  >
                    {formatDayNumber(iso)}
                  </span>
                </div>

                <div style={styles.dayEventsWrap}>
                  {dayExamList.map((ex) => {
                    const cColor = getCourseColor(ex.course);
                    return (
                      <div
                        key={ex.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                        }}
                      >
                        <GraduationCap size={12} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          {ex.course}: {ex.title}
                        </span>
                      </div>
                    );
                  })}

                  {dayTopicList.map((t) => {
                    const cColor = getCourseColor(t.course);
                    return (
                      <div
                        key={t.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                        }}
                      >
                        <BookOpen size={12} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          <strong>{t.course}:</strong> {t.topic}
                        </span>
                      </div>
                    );
                  })}

                  {dayHwList.map((h) => {
                    const cColor = getCourseColor(h.course);
                    return (
                      <div
                        key={h.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                          opacity: h.completed ? 0.55 : 1,
                          textDecoration: h.completed ? 'line-through' : 'none',
                        }}
                      >
                        <CheckCircle2 size={12} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          {h.dueTime ? `${h.dueTime} · ` : ''}
                          <strong>{h.course}:</strong> {h.title}
                        </span>
                      </div>
                    );
                  })}

                  {totalItems === 0 && (
                    <div style={styles.emptyDayHint}>
                      Kayıt yok · Açmak için dokun
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </main>
      )}

      {/* GÜNLÜK GÖRÜNÜM */}
      {viewMode === 'day' && (
        <main
          key={`day-${selectedDate}`}
          className="ajanda-view-enter"
          style={styles.singleDayGrid}
        >
          {(() => {
            const isToday = selectedDate === todayISO;
            const dayTopicList = topics.filter((t) => t.date === selectedDate);
            const dayHwList = homeworks.filter((h) => h.date === selectedDate);
            const dayExamList = exams.filter((ex) => ex.date === selectedDate);
            const totalItems =
              dayTopicList.length + dayHwList.length + dayExamList.length;

            return (
              <div
                onClick={() => openDayDetail(selectedDate)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ')
                    openDayDetail(selectedDate);
                }}
                className="ajanda-interactive-card"
                style={{
                  ...styles.dayCard,
                  ...styles.dayCardLarge,
                  ...styles.dayCardSelected,
                }}
              >
                <div style={styles.dayCardHeader}>
                  <div>
                    <span style={styles.dayName}>
                      {formatDayShort(selectedDate)}
                    </span>
                    <p style={styles.dayFullSubtitle}>
                      {formatFullTurkishDate(selectedDate)}
                    </p>
                  </div>

                  <span
                    style={{
                      ...styles.dayNumberCircle,
                      ...(isToday ? styles.dayNumberToday : {}),
                    }}
                  >
                    {formatDayNumber(selectedDate)}
                  </span>
                </div>

                <div style={styles.dayEventsWrap}>
                  {dayExamList.map((ex) => {
                    const cColor = getCourseColor(ex.course);
                    return (
                      <div
                        key={ex.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                        }}
                      >
                        <GraduationCap size={13} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          {ex.time ? `${ex.time} · ` : ''}
                          <strong>{ex.course}:</strong> {ex.title}
                        </span>
                      </div>
                    );
                  })}

                  {dayTopicList.map((t) => {
                    const cColor = getCourseColor(t.course);
                    return (
                      <div
                        key={t.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                        }}
                      >
                        <BookOpen size={13} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          <strong>{t.course}:</strong> {t.topic}
                        </span>
                      </div>
                    );
                  })}

                  {dayHwList.map((h) => {
                    const cColor = getCourseColor(h.course);
                    return (
                      <div
                        key={h.id}
                        style={{
                          ...styles.eventPill,
                          background: hexToSoftBg(cColor, isDark),
                          color: cColor,
                          borderLeft: `3px solid ${cColor}`,
                          opacity: h.completed ? 0.55 : 1,
                          textDecoration: h.completed ? 'line-through' : 'none',
                        }}
                      >
                        <CheckCircle2 size={13} style={{ flexShrink: 0 }} />
                        <span style={styles.truncateText}>
                          {h.dueTime ? `${h.dueTime} · ` : ''}
                          <strong>{h.course}:</strong> {h.title}
                        </span>
                      </div>
                    );
                  })}

                  {totalItems === 0 && (
                    <div style={styles.emptyDayHint}>
                      Bu günde kayıt yok · Konu veya ödev eklemek için dokun
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
      )}

      {/* AYLIK GÖRÜNÜM */}
      {viewMode === 'month' && (
        <main
          key={`month-${selectedDate.slice(0, 7)}`}
          className="ajanda-view-enter"
          style={styles.monthWrapper}
        >
          <div style={styles.monthWeekHeader}>
            {weekdayHeaders.map((label) => (
              <div key={label} style={styles.monthWeekdayCell}>
                {label}
              </div>
            ))}
          </div>

          <div style={styles.monthGrid}>
            {monthGrid.map(({ iso, inCurrentMonth }) => {
              const isSelected = iso === selectedDate;
              const isToday = iso === todayISO;
              const tCount = topics.filter((t) => t.date === iso).length;
              const hCount = homeworks.filter((h) => h.date === iso).length;
              const eCount = exams.filter((ex) => ex.date === iso).length;
              const hasAlertOnDay = activeReminders.some(
                (r) => r.targetDate === iso
              );

              const firstCourseForDot =
                exams.find((ex) => ex.date === iso)?.course ||
                homeworks.find((h) => h.date === iso)?.course ||
                topics.find((t) => t.date === iso)?.course;

              return (
                <div
                  key={iso}
                  onClick={() => openDayDetail(iso)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') openDayDetail(iso);
                  }}
                  className="ajanda-interactive-card ajanda-month-cell"
                  style={{
                    ...styles.monthCell,
                    opacity: inCurrentMonth ? 1 : 0.45,
                    ...(isSelected ? styles.dayCardSelected : {}),
                  }}
                >
                  <div style={styles.monthCellTop}>
                    {hasAlertOnDay ? (
                      <span style={styles.dayAlertDot}>?</span>
                    ) : firstCourseForDot ? (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          background: getCourseColor(firstCourseForDot),
                          display: 'inline-block',
                        }}
                      />
                    ) : (
                      <span />
                    )}
                    <span
                      style={{
                        ...styles.monthDayNum,
                        ...(isToday ? styles.dayNumberToday : {}),
                      }}
                    >
                      {formatDayNumber(iso)}
                    </span>
                  </div>

                  <div style={styles.monthDotsWrap}>
                    {eCount > 0 && (
                      <span style={styles.monthExamBadge}>{eCount} sınav</span>
                    )}
                    {tCount > 0 && (
                      <span style={styles.monthTopicBadge}>{tCount} konu</span>
                    )}
                    {hCount > 0 && (
                      <span style={styles.monthHwBadge}>{hCount} ödev</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* TÜM YAKLAŞAN ÖDEVLER GÖRÜNÜMÜ */}
      {viewMode === 'homework' && (
        <main
          key="view-homework"
          className="ajanda-view-enter"
          style={styles.sectionPanel}
        >
          <div style={styles.panelHeader}>
            <div>
              <span style={styles.panelEyebrow}>Görev Takibi</span>
              <h1 style={styles.panelTitle}>Tüm Yaklaşan Ödevler</h1>
            </div>
            <button
              type="button"
              onClick={openQuickAdd}
              className="ajanda-btn-soft"
              style={styles.panelAddBtn}
            >
              <Plus size={16} />
              Yeni Ödev Ekle
            </button>
          </div>

          {upcomingHomeworks.length === 0 ? (
            <p style={styles.emptyPanelText}>
              Yaklaşan ödev bulunmuyor. Sağ üstteki + butonuyla ödev
              ekleyebilirsin.
            </p>
          ) : (
            <div style={styles.panelList}>
              {upcomingHomeworks.map((h) => {
                const cColor = getCourseColor(h.course);
                return (
                  <div
                    key={h.id}
                    className="ajanda-interactive-card"
                    style={{
                      ...styles.panelCard,
                      borderLeft: `4px solid ${cColor}`,
                      opacity: h.completed ? 0.65 : 1,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleHomework(h.id)}
                      className="ajanda-btn-soft"
                      style={styles.checkBtn}
                      aria-label="Tamamlandı işaretle"
                    >
                      {h.completed ? (
                        <CheckCircle2 size={20} color="#16a34a" />
                      ) : (
                        <Circle size={20} color="#94a3b8" />
                      )}
                    </button>

                    <div
                      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      onClick={() => openDayDetail(h.date)}
                    >
                      <div style={styles.panelCardTop}>
                        <span
                          style={{
                            ...styles.courseDynamicBadge,
                            background: hexToSoftBg(cColor, isDark),
                            color: cColor,
                          }}
                        >
                          {h.course}
                        </span>
                        {h.dueTime && (
                          <span style={styles.clockBadge}>
                            <Clock size={12} />
                            {h.dueTime}
                          </span>
                        )}
                      </div>

                      <p
                        style={{
                          ...styles.panelItemTitle,
                          textDecoration: h.completed ? 'line-through' : 'none',
                        }}
                      >
                        {h.title}
                      </p>

                      <span style={styles.panelDateBelow}>
                        <CalendarDays size={13} color="var(--text-muted)" />
                        {formatFullTurkishDate(h.date)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteHomework(h.id)}
                      className="ajanda-btn-soft"
                      style={styles.trashBtn}
                      aria-label="Ödevi sil"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* SINAVLAR GÖRÜNÜMÜ */}
      {viewMode === 'exams' && (
        <main
          key="view-exams"
          className="ajanda-view-enter"
          style={styles.sectionPanel}
        >
          <div style={styles.panelHeader}>
            <div>
              <span style={styles.panelEyebrow}>Sınav Takvimi</span>
              <h1 style={styles.panelTitle}>Yaklaşan Sınavlar</h1>
            </div>
          </div>

          <form onSubmit={handleAddExam} style={styles.inlineExamForm}>
            <div style={styles.fourInputGrid}>
              <input
                type="text"
                list="known-courses-datalist"
                placeholder="Ders adı (ör. Sinyaller)"
                value={examCourse}
                onChange={(e) => setExamCourse(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="text"
                placeholder="Sınav adı (ör. Vize 1)"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="time"
                value={examTime}
                onChange={(e) => setExamTime(e.target.value)}
                style={styles.input}
              />
            </div>
            <button
              type="submit"
              className="ajanda-btn-soft"
              style={styles.examSubmitBtn}
            >
              + Sınav Ekle
            </button>
          </form>

          {upcomingExams.length === 0 ? (
            <p style={styles.emptyPanelText}>
              Yaklaşan sınav bulunmuyor. Yukarıdaki formdan sınav ekleyebilirsin.
            </p>
          ) : (
            <div style={styles.panelList}>
              {upcomingExams.map((ex) => {
                const cColor = getCourseColor(ex.course);
                return (
                  <div
                    key={ex.id}
                    className="ajanda-interactive-card"
                    style={{
                      ...styles.panelCard,
                      borderLeft: `4px solid ${cColor}`,
                    }}
                  >
                    <div
                      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      onClick={() => openDayDetail(ex.date)}
                    >
                      <div style={styles.panelCardTop}>
                        <span
                          style={{
                            ...styles.courseDynamicBadge,
                            background: hexToSoftBg(cColor, isDark),
                            color: cColor,
                          }}
                        >
                          {ex.course}
                        </span>
                        <span style={styles.panelItemTitle}>{ex.title}</span>
                      </div>

                      <div style={styles.panelDateBelow}>
                        <CalendarDays size={13} color={cColor} />
                        <strong style={{ color: cColor }}>
                          {formatFullTurkishDate(ex.date)}
                          {ex.time ? ` · ${ex.time}` : ''}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteExam(ex.id)}
                      className="ajanda-btn-soft"
                      style={styles.trashBtn}
                      aria-label="Sınavı sil"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* GÜNE TIKLAYINCA VEYA + BUTONUNA BASINCA AÇILAN PENCERE */}
      {isDaySheetOpen && (
        <div
          className={
            isDaySheetClosing
              ? 'ajanda-backdrop-exit'
              : 'ajanda-backdrop-enter'
          }
          style={styles.backdrop}
          onClick={() => closeDaySheetAnimated()}
          role="presentation"
        >
          <div
            className={
              isDaySheetClosing ? 'ajanda-modal-exit' : 'ajanda-modal-enter'
            }
            style={styles.modal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Gün detayı ve kayıt ekleme"
          >
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalEyebrow}>Seçili Gün</span>
                <h2 style={styles.modalTitle}>
                  {formatFullTurkishDate(selectedDate)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => closeDaySheetAnimated()}
                className="ajanda-btn-soft"
                style={styles.closeBtn}
                aria-label="Kapat"
              >
                <X size={19} />
              </button>
            </div>

            <div style={styles.modalTabs}>
              <button
                type="button"
                onClick={() => setDaySheetTab('all')}
                className="ajanda-btn-soft"
                style={{
                  ...styles.tabBtn,
                  ...(daySheetTab === 'all' ? styles.tabBtnActive : {}),
                }}
              >
                İçerik (
                {selectedDayTopics.length + selectedDayHomeworks.length})
              </button>
              <button
                type="button"
                onClick={() => setDaySheetTab('add-homework')}
                className="ajanda-btn-soft"
                style={{
                  ...styles.tabBtn,
                  ...(daySheetTab === 'add-homework' ? styles.tabBtnActive : {}),
                }}
              >
                + Ödev Ekle
              </button>
              <button
                type="button"
                onClick={() => setDaySheetTab('add-topic')}
                className="ajanda-btn-soft"
                style={{
                  ...styles.tabBtn,
                  ...(daySheetTab === 'add-topic' ? styles.tabBtnActive : {}),
                }}
              >
                + Konu Ekle
              </button>
            </div>

            {daySheetTab === 'all' && (
              <div
                key="tab-all"
                className="ajanda-tab-content"
                style={styles.modalBody}
              >
                <div>
                  <div style={styles.sectionHeaderRow}>
                    <h3 style={styles.sectionHeading}>
                      Ödevler ({selectedDayHomeworks.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDaySheetTab('add-homework')}
                      style={styles.smallLinkBtn}
                    >
                      + Ödev Ekle
                    </button>
                  </div>

                  {selectedDayHomeworks.length === 0 ? (
                    <p style={styles.emptyModalText}>Bu güne kayıtlı ödev yok.</p>
                  ) : (
                    <div style={styles.modalList}>
                      {selectedDayHomeworks.map((h) => {
                        const cColor = getCourseColor(h.course);
                        return (
                          <div
                            key={h.id}
                            style={{
                              ...styles.modalItemCard,
                              opacity: h.completed ? 0.65 : 1,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleHomework(h.id)}
                              className="ajanda-btn-soft"
                              style={styles.checkBtn}
                              aria-label="Tamamlandı işaretle"
                            >
                              {h.completed ? (
                                <CheckCircle2 size={19} color="#16a34a" />
                              ) : (
                                <Circle size={19} color="#94a3b8" />
                              )}
                            </button>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={styles.itemMetaRow}>
                                <span
                                  style={{
                                    ...styles.courseDynamicBadge,
                                    background: hexToSoftBg(cColor, isDark),
                                    color: cColor,
                                  }}
                                >
                                  {h.course}
                                </span>
                                {h.dueTime && (
                                  <span style={styles.clockBadge}>
                                    <Clock size={12} />
                                    {h.dueTime}
                                  </span>
                                )}
                              </div>
                              <p
                                style={{
                                  ...styles.itemMainText,
                                  textDecoration: h.completed
                                    ? 'line-through'
                                    : 'none',
                                }}
                              >
                                {h.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteHomework(h.id)}
                              className="ajanda-btn-soft"
                              style={styles.trashBtn}
                              aria-label="Ödevi sil"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <div style={styles.sectionHeaderRow}>
                    <h3 style={styles.sectionHeading}>
                      İşlenen Ders Konuları ({selectedDayTopics.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDaySheetTab('add-topic')}
                      style={styles.smallLinkBtn}
                    >
                      + Konu Ekle
                    </button>
                  </div>

                  {selectedDayTopics.length === 0 ? (
                    <p style={styles.emptyModalText}>
                      Bu güne kayıtlı ders konusu yok.
                    </p>
                  ) : (
                    <div style={styles.modalList}>
                      {selectedDayTopics.map((t) => {
                        const cColor = getCourseColor(t.course);
                        return (
                          <div key={t.id} style={styles.modalTopicCard}>
                            <div style={styles.itemMetaRow}>
                              <span
                                style={{
                                  ...styles.courseDynamicBadge,
                                  background: hexToSoftBg(cColor, isDark),
                                  color: cColor,
                                }}
                              >
                                {t.course}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteTopic(t.id)}
                                className="ajanda-btn-soft"
                                style={styles.trashBtn}
                                aria-label="Konuyu sil"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                            <p style={styles.itemMainText}>{t.topic}</p>
                            {t.notes && (
                              <p style={styles.noteText}>{t.notes}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {daySheetTab === 'add-homework' && (
              <form
                key="tab-add-hw"
                onSubmit={handleAddHomework}
                className="ajanda-tab-content"
                style={styles.modalForm}
              >
                <label style={styles.fieldLabel}>
                  Tarih
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Ders Adı
                  <input
                    type="text"
                    list="known-courses-datalist"
                    placeholder="Ör. Mikrodenetleyiciler"
                    value={hwCourse}
                    onChange={(e) => setHwCourse(e.target.value)}
                    style={styles.input}
                    required
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Ödev Açıklaması
                  <input
                    type="text"
                    placeholder="Ör. Lab 3 raporu teslimi"
                    value={hwTitle}
                    onChange={(e) => setHwTitle(e.target.value)}
                    style={styles.input}
                    required
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Teslim Saati (isteğe bağlı)
                  <input
                    type="time"
                    value={hwDueTime}
                    onChange={(e) => setHwDueTime(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <button
                  type="submit"
                  className="ajanda-btn-soft"
                  style={styles.greenBtn}
                >
                  Ödevi Kaydet
                </button>
              </form>
            )}

            {daySheetTab === 'add-topic' && (
              <form
                key="tab-add-topic"
                onSubmit={handleAddTopic}
                className="ajanda-tab-content"
                style={styles.modalForm}
              >
                <label style={styles.fieldLabel}>
                  Tarih
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    style={styles.input}
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Ders Adı
                  <input
                    type="text"
                    list="known-courses-datalist"
                    placeholder="Ör. Sinyaller ve Sistemler"
                    value={topicCourse}
                    onChange={(e) => setTopicCourse(e.target.value)}
                    style={styles.input}
                    required
                  />
                </label>

                <label style={styles.fieldLabel}>
                  İşlenen Konu
                  <input
                    type="text"
                    placeholder="Ör. Laplace Dönüşümü"
                    value={topicTitle}
                    onChange={(e) => setTopicTitle(e.target.value)}
                    style={styles.input}
                    required
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Ders Notu (isteğe bağlı)
                  <textarea
                    placeholder="Formül, sayfa numarası veya önemli hatırlatma..."
                    value={topicNotes}
                    onChange={(e) => setTopicNotes(e.target.value)}
                    rows={3}
                    style={styles.textarea}
                  />
                </label>

                <button
                  type="submit"
                  className="ajanda-btn-soft"
                  style={styles.primaryBtn}
                >
                  Konuyu Kaydet
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* SORU İŞARETİ (?) HATIRLATMALAR & BİLDİRİMLER PENCERESİ */}
      {isRemindersOpen && (
        <div
          className={
            isRemindersClosing
              ? 'ajanda-backdrop-exit'
              : 'ajanda-backdrop-enter'
          }
          style={styles.backdrop}
          onClick={() => closeRemindersAnimated()}
          role="presentation"
        >
          <div
            className={
              isRemindersClosing ? 'ajanda-modal-exit' : 'ajanda-modal-enter'
            }
            style={styles.modal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Hatırlatmalar ve bildirimler"
          >
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.modalEyebrow}>Uyarı Merkezi</span>
                <h2 style={styles.modalTitle}>Hatırlatmalar &amp; Bildirimler</h2>
              </div>
              <button
                type="button"
                onClick={() => closeRemindersAnimated()}
                className="ajanda-btn-soft"
                style={styles.closeBtn}
                aria-label="Kapat"
              >
                <X size={19} />
              </button>
            </div>

            <div style={styles.ruleBanner}>
              <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)' }}>
                <strong>Otomatik Zamanlama:</strong> Sınavlar{' '}
                <strong>3 gün önce saat 13:00</strong>&apos;te, ödevler ise{' '}
                <strong>1 gün önce saat 13:00</strong>&apos;te burada uyarılır.
              </div>
              {notifPermission !== 'unsupported' &&
                notifPermission !== 'granted' && (
                  <button
                    type="button"
                    onClick={requestBrowserNotificationPermission}
                    className="ajanda-btn-soft"
                    style={styles.enableNotifBtn}
                  >
                    <Bell size={14} />
                    Cihaz Bildirimlerini Aç
                  </button>
                )}
            </div>

            <div style={styles.modalList}>
              {activeReminders.length === 0 ? (
                <p style={styles.emptyModalText}>
                  Şu an zamanı gelmiş aktif bir sınav veya ödev hatırlatması yok.
                </p>
              ) : (
                activeReminders.map((alert) => (
                  <div
                    key={alert.id}
                    onClick={() => {
                      closeRemindersAnimated(() => {
                        openDayDetail(alert.targetDate);
                      });
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        closeRemindersAnimated(() => {
                          openDayDetail(alert.targetDate);
                        });
                      }
                    }}
                    className="ajanda-interactive-card"
                    style={{
                      ...styles.alertCard,
                      ...(alert.kind === 'exam'
                        ? styles.alertCardExam
                        : styles.alertCardHw),
                    }}
                  >
                    <span
                      style={
                        alert.kind === 'exam'
                          ? styles.alertTypeExam
                          : styles.alertTypeHw
                      }
                    >
                      {alert.kind === 'exam'
                        ? '? Sınav Hatırlatması (3 Gün Önce)'
                        : '? Ödev Hatırlatması (1 Gün Önce)'}
                    </span>

                    <p style={styles.alertHeading}>
                      {alert.course} — {alert.title}
                    </p>

                    <p style={styles.alertTargetDate}>
                      Hedef Tarih: {formatFullTurkishDate(alert.targetDate)}
                      {alert.targetTime ? ` · ${alert.targetTime}` : ''}
                    </p>

                    <span style={styles.alertTriggerSub}>
                      {alert.triggerLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <datalist id="known-courses-datalist">
        {knownCourses.map((c) => (
          <option key={c.key} value={c.display} />
        ))}
      </datalist>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 1180,
    margin: '0 auto',
    paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))',
    paddingRight: 'calc(12px + env(safe-area-inset-right, 0px))',
    paddingBottom: 'calc(48px + env(safe-area-inset-bottom, 0px))',
    paddingLeft: 'calc(12px + env(safe-area-inset-left, 0px))',
    boxSizing: 'border-box',
  },
  topBar: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    padding: '12px 14px',
    boxShadow: 'var(--shadow)',
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  topLeft: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minWidth: 0,
  },
  monthLabel: {
    fontSize: 17,
    fontWeight: 700,
    textTransform: 'capitalize',
    color: 'var(--text)',
    whiteSpace: 'nowrap',
  },
  navRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  iconActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 9,
    border: '1px solid var(--border)',
    background: 'var(--surface)',
    color: 'var(--text)',
    cursor: 'pointer',
  },
  todayBtn: {
    height: 32,
    padding: '0 10px',
    borderRadius: 9,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    fontWeight: 600,
    fontSize: 12,
    cursor: 'pointer',
  },
  topRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  menuBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
  drawerSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
  },
  drawerSectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  drawerSectionLabel: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--text-muted)',
  },
  drawerThemeActiveBadge: {
    fontSize: 11,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 999,
    background: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  drawerSubGroupLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-muted)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
  },
  themeCardTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  themeCardIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--accent)',
  },
  swatchMiniRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
  },
  swatchMiniDot: {
    width: 11,
    height: 11,
    borderRadius: 999,
    border: '1px solid rgba(15, 23, 42, 0.16)',
  },
  themeActiveTag: {
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--accent)',
  },
  themeCardTitle: {
    fontSize: 12,
    fontWeight: 700,
    lineHeight: 1.25,
    color: 'var(--text)',
  },
  themeCardSub: {
    fontSize: 10,
    lineHeight: 1.3,
    color: 'var(--text-muted)',
  },
  drawerNavBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 11,
    border: '1px solid var(--border)',
    background: 'var(--surface)',
    color: 'var(--text)',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  drawerNavBtnActive: {
    borderColor: 'var(--accent)',
    color: 'var(--accent)',
    background: 'var(--surface-selected)',
  },
  drawerCountPill: {
    fontSize: 11,
    fontWeight: 700,
    padding: '2px 7px',
    borderRadius: 999,
    background: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  secondaryActionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px',
    borderRadius: 10,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    fontWeight: 600,
    fontSize: 12,
    cursor: 'pointer',
  },
  cancelSmallBtn: {
    padding: '9px 12px',
    borderRadius: 10,
    border: '1px solid var(--border)',
    background: 'var(--surface)',
    color: 'var(--text-muted)',
    fontWeight: 600,
    fontSize: 12,
    cursor: 'pointer',
  },
  errorBanner: {
    margin: 0,
    padding: '9px 12px',
    borderRadius: 10,
    background: 'rgba(220, 38, 38, 0.14)',
    border: '1px solid #ef4444',
    color: '#ef4444',
    fontSize: 12,
    fontWeight: 600,
  },
  scheduleDayCard: {
    backgroundColor: 'var(--surface-card-alt)',
    backgroundImage: 'var(--card-bg-image)',
    backgroundSize: 'var(--card-bg-size)',
    border: '1px solid var(--border)',
    borderRadius: 13,
    padding: 9,
    minHeight: 130,
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
  },
  scheduleDayHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottom: '1px solid var(--border)',
    paddingBottom: 5,
  },
  scheduleDayTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--text)',
  },
  miniPlusBtn: {
    width: 22,
    height: 22,
    borderRadius: 7,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  scheduleDayList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
    flex: 1,
  },
  scheduleEmptyText: {
    margin: 'auto 0',
    textAlign: 'center',
    fontSize: 11,
    color: 'var(--text-muted)',
  },
  scheduleSlotPill: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 4,
    padding: '5px 7px',
    borderRadius: 8,
  },
  scheduleMetaLine: {
    fontSize: 10,
    color: 'var(--text-muted)',
    fontWeight: 600,
    marginTop: 1,
  },
  slotDeleteBtn: {
    border: 'none',
    background: 'transparent',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: 0,
    display: 'inline-flex',
  },
  attachmentBox: {
    border: '1px solid var(--border)',
    borderRadius: 14,
    background: 'var(--surface-card-alt)',
    overflow: 'hidden',
  },
  attachmentHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    padding: '10px 12px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
  },
  attachmentTitle: {
    fontSize: 13,
    fontWeight: 700,
    color: 'var(--text)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  zoomControls: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  },
  zoomBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    border: '1px solid var(--border)',
    background: 'var(--surface)',
    color: 'var(--text)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  zoomPercent: {
    fontSize: 12,
    fontWeight: 700,
    minWidth: 42,
    textAlign: 'center',
    color: 'var(--text)',
  },
  removeFileBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    border: '1px solid rgba(239, 68, 68, 0.4)',
    background: 'rgba(220, 38, 38, 0.12)',
    color: '#ef4444',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  attachmentPlaceholder: {
    padding: 22,
    textAlign: 'center',
    fontSize: 13,
    color: 'var(--text-muted)',
  },
  viewerViewport: {
    maxHeight: 540,
    overflow: 'auto',
    padding: 12,
    background: 'var(--bg)',
  },
  pdfFrame: {
    width: '100%',
    height: 480,
    border: 'none',
    borderRadius: 8,
    background: '#ffffff',
  },
  previewImg: {
    display: 'block',
    maxWidth: '100%',
    height: 'auto',
    margin: '0 auto',
    borderRadius: 8,
  },
  segmented: {
    display: 'inline-flex',
    alignItems: 'center',
    background: 'var(--surface-subtle)',
    padding: 3,
    borderRadius: 10,
    border: '1px solid var(--border)',
    gap: 2,
    flexShrink: 0,
  },
  segBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    border: 'none',
    background: 'transparent',
    color: 'var(--text-muted)',
    fontWeight: 600,
    fontSize: 12,
    padding: '6px 9px',
    borderRadius: 8,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  segBtnActive: {
    background: 'var(--surface)',
    color: 'var(--accent)',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)',
  },
  reminderBtn: {
    position: 'relative',
    width: 34,
    height: 34,
    borderRadius: 10,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
  reminderBtnAlert: {
    border: '1px solid #fca5a5',
    background: 'rgba(220, 38, 38, 0.14)',
    color: '#ef4444',
  },
  reminderBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 17,
    height: 17,
    padding: '0 4px',
    borderRadius: 999,
    background: '#dc2626',
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePicker: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: 'var(--surface-subtle)',
    border: '1px solid var(--border)',
    borderRadius: 10,
    padding: '5px 8px',
  },
  dateInput: {
    border: 'none',
    background: 'transparent',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text)',
    outline: 'none',
  },
  plusBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: 'none',
    background: 'var(--accent)',
    color: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.28)',
    flexShrink: 0,
  },
  weekGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
    gap: 10,
  },
  singleDayGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr',
  },
  dayCard: {
    backgroundColor: 'var(--surface)',
    backgroundImage: 'var(--card-bg-image)',
    backgroundSize: 'var(--card-bg-size)',
    border: '1px solid var(--border)',
    borderRadius: 16,
    padding: 13,
    minHeight: 195,
    boxShadow: 'var(--shadow)',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    color: 'var(--text)',
  },
  dayCardLarge: {
    minHeight: 340,
    padding: 18,
  },
  dayCardSelected: {
    border: '2px solid var(--accent)',
    backgroundColor: 'var(--surface-selected)',
  },
  dayCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border)',
    paddingBottom: 8,
  },
  dayName: {
    fontSize: 13,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'capitalize',
  },
  dayAlertDot: {
    width: 18,
    height: 18,
    borderRadius: 999,
    background: '#dc2626',
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 800,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayFullSubtitle: {
    margin: '2px 0 0',
    fontSize: 17,
    fontWeight: 700,
    textTransform: 'capitalize',
    color: 'var(--text)',
  },
  dayNumberCircle: {
    width: 30,
    height: 30,
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 700,
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
  },
  dayNumberToday: {
    background: 'var(--accent)',
    color: '#ffffff',
  },
  dayEventsWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    flex: 1,
  },
  eventPill: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 600,
    padding: '5px 8px',
    borderRadius: 8,
  },
  truncateText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  emptyDayHint: {
    margin: 'auto 0',
    textAlign: 'center',
    fontSize: 12,
    color: 'var(--text-muted)',
  },
  monthWrapper: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 18,
    padding: 12,
    boxShadow: 'var(--shadow)',
  },
  monthWeekHeader: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: 6,
    marginBottom: 8,
  },
  monthWeekdayCell: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--text-muted)',
    padding: '4px 0',
  },
  monthGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: 6,
  },
  monthCell: {
    minHeight: 84,
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: 7,
    backgroundColor: 'var(--surface-card-alt)',
    backgroundImage: 'var(--card-bg-image)',
    backgroundSize: 'var(--card-bg-size)',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 4,
    color: 'var(--text)',
  },
  monthCellTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthDayNum: {
    width: 24,
    height: 24,
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--text)',
  },
  monthDotsWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  monthExamBadge: {
    fontSize: 10,
    fontWeight: 700,
    background: 'var(--warning-soft)',
    color: 'var(--warning)',
    padding: '2px 5px',
    borderRadius: 5,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  monthTopicBadge: {
    fontSize: 10,
    fontWeight: 600,
    background: 'var(--accent-soft)',
    color: 'var(--accent)',
    padding: '2px 5px',
    borderRadius: 5,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  monthHwBadge: {
    fontSize: 10,
    fontWeight: 600,
    background: 'var(--success-soft)',
    color: 'var(--success)',
    padding: '2px 5px',
    borderRadius: 5,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sectionPanel: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 18,
    padding: 18,
    boxShadow: 'var(--shadow)',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    color: 'var(--text)',
  },
  panelHeader: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    borderBottom: '1px solid var(--border)',
    paddingBottom: 12,
  },
  panelEyebrow: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--accent)',
  },
  panelTitle: {
    margin: '2px 0 0',
    fontSize: 21,
    fontWeight: 700,
    color: 'var(--text)',
  },
  panelAddBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '9px 13px',
    borderRadius: 10,
    border: 'none',
    background: 'var(--accent)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  inlineExamForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    background: 'var(--surface-subtle)',
    padding: 12,
    borderRadius: 14,
    border: '1px solid var(--border)',
  },
  fourInputGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 8,
  },
  emptyPanelText: {
    margin: '16px 0',
    textAlign: 'center',
    fontSize: 14,
    color: 'var(--text-muted)',
  },
  panelList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  panelCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    border: '1px solid var(--border)',
    background: 'var(--surface-card-alt)',
  },
  panelCardTop: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  courseDynamicBadge: {
    fontSize: 11,
    fontWeight: 700,
    padding: '3px 9px',
    borderRadius: 7,
  },
  panelItemTitle: {
    margin: '4px 0 0',
    fontSize: 15,
    fontWeight: 700,
    color: 'var(--text)',
  },
  panelDateBelow: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--text-muted)',
  },
  backdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))',
    paddingRight: 'calc(14px + env(safe-area-inset-right, 0px))',
    paddingBottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    paddingLeft: 'calc(14px + env(safe-area-inset-left, 0px))',
    zIndex: 50,
    boxSizing: 'border-box',
  },
  modal: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '86dvh',
    overflowY: 'auto',
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: 20,
    padding: 18,
    boxShadow: '0 20px 48px rgba(0, 0, 0, 0.35)',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    willChange: 'transform, opacity',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  modalEyebrow: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--accent)',
  },
  modalTitle: {
    margin: '2px 0 0',
    fontSize: 19,
    fontWeight: 700,
    textTransform: 'capitalize',
    color: 'var(--text)',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
    color: 'var(--text)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  modalTabs: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 6,
    background: 'var(--surface-subtle)',
    padding: 4,
    borderRadius: 12,
  },
  tabBtn: {
    border: 'none',
    background: 'transparent',
    padding: '8px 6px',
    borderRadius: 9,
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--text-muted)',
    cursor: 'pointer',
  },
  tabBtnActive: {
    background: 'var(--surface)',
    color: 'var(--accent)',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)',
  },
  modalBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  sectionHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionHeading: {
    margin: 0,
    fontSize: 15,
    fontWeight: 700,
    color: 'var(--text)',
  },
  smallLinkBtn: {
    border: 'none',
    background: 'transparent',
    color: 'var(--accent)',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyModalText: {
    margin: 0,
    fontSize: 13,
    color: 'var(--text-muted)',
    background: 'var(--surface-subtle)',
    padding: 12,
    borderRadius: 10,
    textAlign: 'center',
  },
  modalList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  modalItemCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    border: '1px solid var(--border)',
    background: 'var(--surface-card-alt)',
  },
  modalTopicCard: {
    padding: 11,
    borderRadius: 12,
    border: '1px solid var(--border)',
    background: 'var(--surface-subtle)',
  },
  checkBtn: {
    border: 'none',
    background: 'transparent',
    padding: 2,
    cursor: 'pointer',
  },
  itemMetaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  clockBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--warning)',
    background: 'var(--warning-soft)',
    padding: '2px 7px',
    borderRadius: 6,
  },
  itemMainText: {
    margin: '2px 0 0',
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--text)',
  },
  noteText: {
    margin: '4px 0 0',
    fontSize: 13,
    color: 'var(--text-muted)',
    whiteSpace: 'pre-wrap',
  },
  trashBtn: {
    border: 'none',
    background: 'transparent',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: 4,
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 11,
  },
  fieldLabel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid var(--border)',
    fontSize: 14,
    background: 'var(--surface-card-alt)',
    color: 'var(--text)',
    outline: 'none',
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid var(--border)',
    fontSize: 14,
    background: 'var(--surface-card-alt)',
    color: 'var(--text)',
    resize: 'vertical',
    outline: 'none',
    boxSizing: 'border-box',
  },
  primaryBtn: {
    padding: '11px 14px',
    borderRadius: 10,
    border: 'none',
    background: 'var(--accent)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: 14,
    cursor: 'pointer',
  },
  greenBtn: {
    padding: '11px 14px',
    borderRadius: 10,
    border: 'none',
    background: 'var(--success)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: 14,
    cursor: 'pointer',
  },
  examSubmitBtn: {
    padding: '10px 12px',
    borderRadius: 10,
    border: 'none',
    background: '#d97706',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 13,
    cursor: 'pointer',
  },
  ruleBanner: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    background: 'var(--surface-subtle)',
    border: '1px solid var(--border)',
  },
  enableNotifBtn: {
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '7px 11px',
    borderRadius: 8,
    border: 'none',
    background: 'var(--accent)',
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  alertCard: {
    padding: 12,
    borderRadius: 12,
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  alertCardExam: {
    background: 'var(--warning-soft)',
    border: '1px solid var(--warning)',
  },
  alertCardHw: {
    background: 'rgba(220, 38, 38, 0.14)',
    border: '1px solid #ef4444',
  },
  alertTypeExam: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--warning)',
  },
  alertTypeHw: {
    fontSize: 11,
    fontWeight: 700,
    color: '#ef4444',
  },
  alertHeading: {
    margin: '2px 0 0',
    fontSize: 14,
    fontWeight: 700,
    color: 'var(--text)',
  },
  alertTargetDate: {
    margin: 0,
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
  },
  alertTriggerSub: {
    fontSize: 11,
    color: 'var(--text-muted)',
  },
};

export default App;
