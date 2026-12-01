// Next.js 16의 정적 내보내기는 화면 데이터 파일 이름을 만들 때 "/"만 "."으로 바꾼다.
// Windows에서는 경로 구분자가 "\"라서 out/…/__next.a/b.txt 처럼 폴더가 생기고,
// 브라우저가 요청하는 __next.a.b.txt 는 404가 된다. 빌드 후 이름을 바로잡는다.
// 폴더가 생기지 않는 환경(Linux 등)에서는 아무것도 하지 않는다.
import { readdirSync, renameSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../out", import.meta.url));

const folders = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith("__next."))
  .map((entry) => join(entry.parentPath, entry.name));

let moved = 0;
for (const folder of folders) {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
  for (const file of files) {
    const source = join(file.parentPath, file.name);
    renameSync(source, `${folder}.${relative(folder, source).split(sep).join(".")}`);
    moved++;
  }
  rmSync(folder, { recursive: true });
}
if (moved) console.log(`화면 데이터 파일 ${moved}개의 이름을 바로잡았습니다.`);
