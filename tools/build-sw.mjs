// 빌드 결과(out/)의 파일 목록과 내용 해시를 out/sw.js에 채운다.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../out", import.meta.url));

const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(out, join(entry.parentPath, entry.name)).split(sep).join("/"))
  .filter((path) => path !== "sw.js")
  .sort();

const template = readFileSync(join(out, "sw.js"), "utf8");
const hash = createHash("sha256").update(template);
for (const path of files) hash.update(path).update(readFileSync(join(out, path)));

// "learn/index.html"은 브라우저가 요청하는 주소인 "learn/"로 저장한다. 경로는 sw.js 기준 상대 경로.
const urls = files.map((path) => `./${path.replace(/(^|\/)index\.html$/, "$1")}`).map(encodeURI);

const filled = template
  .replace('"__CACHE__"', JSON.stringify(`ds-quiz-${hash.digest("hex").slice(0, 12)}`))
  .replace('["__FILES__"]', JSON.stringify(urls));
if (filled.includes("__CACHE__\"") || filled.includes('"__FILES__"')) {
  throw new Error("sw.js의 자리표시자를 채우지 못했습니다.");
}

writeFileSync(join(out, "sw.js"), filled);
console.log(`sw.js: 파일 ${urls.length}개를 캐시에 등록했습니다.`);
