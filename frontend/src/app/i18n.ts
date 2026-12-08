import type { ExerciseId } from './rep-counter';

export type Lang = 'tr' | 'en';

const tr = {
  tagline: 'Kamerayla egzersiz tekrarlarını tarayıcıda sayar.',
  switchLang: 'English',
  exercise: 'Egzersiz',
  exercises: { curl: 'Biceps curl', squat: 'Squat' } as Record<ExerciseId, string>,
  setup: {
    curl: 'Kameraya yan veya çapraz durun. Omuz, dirsek ve bilek kadrajda görünsün.',
    squat: 'Kameraya yan durun. Kalça, diz ve ayak bileği kadrajda görünsün.',
  } as Record<ExerciseId, string>,
  privacy:
    'Görüntü tarayıcınızda işlenir, hiçbir yere yüklenmez ve kaydedilmez. Bu bir tıbbi veya antrenörlük aracı değildir.',
  speak: 'Tekrarları sesli say',
  startCamera: 'Kamerayı başlat',
  chooseVideo: 'Video dosyası seç',
  trySample: 'Örnek videoyla dene',
  loading: 'Model ve görüntü hazırlanıyor…',
  retry: 'Tekrar dene',
  back: 'Başa dön',
  reps: 'Tekrar',
  angle: 'Eklem açısı',
  finish: 'Bitir',
  waiting: {
    curl: 'Kol net görünmüyor. Omuz, dirsek ve bilek kadrajda olsun; sayım bekliyor.',
    squat: 'Bacak net görünmüyor. Kalça, diz ve ayak bileği kadrajda olsun; sayım bekliyor.',
  } as Record<ExerciseId, string>,
  summary: 'Seans özeti',
  duration: 'Süre',
  seconds: 'sn',
  range: 'Hareket aralığı',
  notDetected: 'Eklem algılanmadı',
  speed: 'İşlenen kare hızı',
  restart: 'Yeniden başla',
  errors: {
    denied:
      'Kamera izni verilmedi. Tarayıcı ayarlarından bu site için kamerayı açıp tekrar deneyin.',
    noCamera: 'Kullanılabilir bir kamera bulunamadı. İsterseniz bir video dosyasıyla deneyin.',
    busy: 'Kamera başka bir uygulama tarafından kullanılıyor olabilir.',
    video: 'Video açılamadı. Tarayıcının oynatabildiği bir dosya (ör. MP4/H.264 veya WebM) seçin.',
    generic: 'Başlatılamadı:',
  },
};

export type Strings = typeof tr;

const en: Strings = {
  tagline: 'Counts exercise reps from your camera, entirely in the browser.',
  switchLang: 'Türkçe',
  exercise: 'Exercise',
  exercises: { curl: 'Biceps curl', squat: 'Squat' },
  setup: {
    curl: 'Stand side-on or at an angle to the camera. Keep shoulder, elbow and wrist in view.',
    squat: 'Stand side-on to the camera. Keep hip, knee and ankle in view.',
  },
  privacy:
    'Video is processed in your browser; it is never uploaded or stored. This is not a medical or coaching tool.',
  speak: 'Count reps out loud',
  startCamera: 'Start camera',
  chooseVideo: 'Choose a video file',
  trySample: 'Try the sample video',
  loading: 'Preparing model and video…',
  retry: 'Try again',
  back: 'Back',
  reps: 'Reps',
  angle: 'Joint angle',
  finish: 'Finish',
  waiting: {
    curl: 'Arm not clearly visible. Keep shoulder, elbow and wrist in view; counting is paused.',
    squat: 'Leg not clearly visible. Keep hip, knee and ankle in view; counting is paused.',
  },
  summary: 'Session summary',
  duration: 'Duration',
  seconds: 's',
  range: 'Range of motion',
  notDetected: 'Joint not detected',
  speed: 'Processed frame rate',
  restart: 'Start again',
  errors: {
    denied:
      'Camera permission was not granted. Allow the camera for this site in your browser settings and try again.',
    noCamera: 'No usable camera was found. You can try with a video file instead.',
    busy: 'The camera may be in use by another application.',
    video:
      'The video could not be opened. Choose a file your browser can play (e.g. MP4/H.264 or WebM).',
    generic: 'Could not start:',
  },
};

export const STRINGS: Record<Lang, Strings> = { tr, en };

export function defaultLang(browserLang: string | undefined): Lang {
  return browserLang?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
