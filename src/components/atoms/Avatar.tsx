import type { Teacher } from "@/config/teachers";

/** Generated portrait when the teacher has one, otherwise the gradient with their initial. */
export function Avatar({ teacher, size = 40 }: { teacher: Teacher; size?: number }) {
  if (teacher.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- tiny local webp, next/image adds nothing here
    return <img src={teacher.avatarUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${teacher.avatarGradient}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {teacher.name[0]}
    </div>
  );
}
