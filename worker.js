const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 10000;

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

function error(message, status) {
  return json({ message }, status);
}

function toPost(row) {
  return { id: row.id, title: row.title, content: row.content, createdAt: row.created_at };
}

async function listPosts(env) {
  const result = await env.DB.prepare(
    "SELECT id, title, content, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT 100",
  ).all();
  return json({ posts: result.results.map(toPost) });
}

async function createPost(request, env) {
  const payload = await request.json().catch(() => null);
  const title = typeof payload?.title === "string" ? payload.title.trim() : "";
  const content = typeof payload?.content === "string" ? payload.content.trim() : "";
  if (!title || !content) return error("제목과 내용을 입력해 주세요.", 400);
  if (title.length > MAX_TITLE_LENGTH) return error("제목은 120자 이하로 입력해 주세요.", 400);
  if (content.length > MAX_CONTENT_LENGTH) return error("내용은 10,000자 이하로 입력해 주세요.", 400);

  const post = { id: crypto.randomUUID(), title, content, createdAt: new Date().toISOString() };
  const result = await env.DB.prepare(
    "INSERT INTO posts (id, title, content, created_at) VALUES (?, ?, ?, ?)",
  ).bind(post.id, post.title, post.content, post.createdAt).run();
  if (!result.success) return error("게시글을 저장하지 못했습니다.", 500);
  return json({ post }, 201);
}

async function deletePost(id, env) {
  const result = await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(id).run();
  if (!result.success) return error("게시글을 삭제하지 못했습니다.", 500);
  if (result.meta.changes === 0) return error("게시글을 찾을 수 없습니다.", 404);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/posts") {
        if (request.method === "GET") return listPosts(env);
        if (request.method === "POST") return createPost(request, env);
        return error("허용되지 않는 요청입니다.", 405);
      }
      if (url.pathname.startsWith("/api/posts/")) {
        if (request.method !== "DELETE") return error("허용되지 않는 요청입니다.", 405);
        const id = decodeURIComponent(url.pathname.slice("/api/posts/".length));
        if (!id) return error("게시글 ID가 올바르지 않습니다.", 400);
        return deletePost(id, env);
      }
      return env.ASSETS.fetch(request);
    } catch (cause) {
      console.error("요청 처리 오류", cause);
      return error("서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", 500);
    }
  },
};
