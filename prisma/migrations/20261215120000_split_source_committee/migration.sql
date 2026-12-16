-- Field 22 (now 18): "Comité o mesa directiva" is split into two options. The old value stays in the enum
-- so existing cedulas keep their answer; the app no longer offers it for new answers.
ALTER TYPE "InfoSource" ADD VALUE IF NOT EXISTS 'COMITE_ADMINISTRACION';
ALTER TYPE "InfoSource" ADD VALUE IF NOT EXISTS 'MESA_DIRECTIVA';
