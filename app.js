(() => {
  "use strict";

  const API_URL = "/api/posts";
  const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const form = document.querySelector("#post-form");
  const skipLink = document.querySelector("#skip-link");
  const titleInput = document.querySelector("#post-title");
  const contentInput = document.querySelector("#post-content");
  const titleError = document.querySelector("#title-error");
  const contentError = document.querySelector("#content-error");
  const appStatus = document.querySelector("#app-status");
  const storageBadge = document.querySelector("#storage-badge");
  const postList = document.querySelector("#post-list");
  const postCount = document.querySelector("#post-count");
  const emptyState = document.querySelector("#empty-state");
  const boardTitle = document.querySelector("#board-title");
  const listView = document.querySelector("#list-view");
  const detailView = document.querySelector("#detail-view");
  const detailCard = document.querySelector("#detail-card");
  const detailTitle = document.querySelector("#detail-title");
  const detailContent = document.querySelector("#detail-content");
  const detailTime = document.querySelector("#detail-time");
  const detailNotFound = document.querySelector("#detail-not-found");
  const submitButton = form.querySelector("button[type=submit]");

  let posts = [];
  let serviceAvailable = true;

  function sortPostsByNewest(items) {
    return [...items].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }

  function isValidPost(post) {
    return (
      post !== null &&
      typeof post === "object" &&
      typeof post.id === "string" &&
      post.id.length > 0 &&
      typeof post.title === "string" &&
      post.title.trim().length > 0 &&
      typeof post.content === "string" &&
      post.content.trim().length > 0 &&
      typeof post.createdAt === "string" &&
      !Number.isNaN(Date.parse(post.createdAt))
    );
  }

  async function requestJson(url, options) {
    const response = await fetch(url, options);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(payload?.message || "요청을 처리하지 못했습니다.");
    }
    return payload;
  }

  function showStatus(message, tone = "success") {
    appStatus.textContent = message;
    appStatus.dataset.tone = tone;
  }

  function updateStorageBadge() {
    storageBadge.dataset.state = serviceAvailable ? "available" : "unavailable";
    storageBadge.textContent = serviceAvailable ? "D1 연결됨" : "D1 연결 오류";
  }

  function setFieldError(input, errorElement, message) {
    input.setAttribute("aria-invalid", "true");
    errorElement.textContent = message;
    errorElement.hidden = false;
  }

  function clearFieldError(input, errorElement) {
    input.removeAttribute("aria-invalid");
    errorElement.textContent = "";
    errorElement.hidden = true;
  }

  function buildPostItem(post) {
    const item = document.createElement("li");
    item.className = "post-card";
    item.dataset.postId = post.id;
    const article = document.createElement("article");
    const header = document.createElement("header");
    header.className = "post-card__header";
    const title = document.createElement("h3");
    title.className = "post-title";
    const titleLink = document.createElement("a");
    titleLink.className = "post-title__link";
    titleLink.href = `#post/${encodeURIComponent(post.id)}`;
    titleLink.textContent = post.title;
    titleLink.setAttribute("aria-label", `${post.title} 게시글 상세 보기`);
    title.append(titleLink);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.postId = post.id;
    deleteButton.textContent = "삭제";
    deleteButton.setAttribute("aria-label", `${post.title} 게시글 삭제`);

    const content = document.createElement("p");
    content.className = "post-content";
    content.textContent = post.content;
    const footer = document.createElement("footer");
    footer.className = "post-card__footer";
    const time = document.createElement("time");
    time.className = "post-time";
    time.dateTime = post.createdAt;
    time.textContent = dateFormatter.format(new Date(post.createdAt));
    time.title = new Date(post.createdAt).toLocaleString("ko-KR");
    header.append(title, deleteButton);
    footer.append(time);
    article.append(header, content, footer);
    item.append(article);
    return item;
  }

  function getDetailRoute() {
    const prefix = "#post/";
    const hash = window.location.hash;
    if (!hash.startsWith(prefix)) return { isDetail: false, postId: null };
    try {
      return {
        isDetail: true,
        postId: decodeURIComponent(hash.slice(prefix.length)) || null,
      };
    } catch {
      return { isDetail: true, postId: null };
    }
  }

  function renderCurrentView({ moveFocus = false } = {}) {
    const route = getDetailRoute();
    listView.hidden = route.isDetail;
    detailView.hidden = !route.isDetail;
    skipLink.textContent = route.isDetail
      ? "상세 내용으로 바로가기"
      : "글 작성으로 바로가기";
    if (!route.isDetail) {
      if (moveFocus) boardTitle.focus();
      return;
    }

    const post = posts.find((item) => item.id === route.postId);
    detailCard.hidden = post === undefined;
    detailNotFound.hidden = post !== undefined;
    if (post === undefined) {
      detailView.setAttribute("aria-labelledby", "detail-not-found-title");
      if (moveFocus) detailNotFound.focus();
      return;
    }

    detailView.setAttribute("aria-labelledby", "detail-title");
    detailTitle.textContent = post.title;
    detailContent.textContent = post.content;
    detailTime.dateTime = post.createdAt;
    detailTime.textContent = dateFormatter.format(new Date(post.createdAt));
    detailTime.title = new Date(post.createdAt).toLocaleString("ko-KR");
    if (moveFocus) detailTitle.focus();
  }

  function renderPosts() {
    const fragment = document.createDocumentFragment();
    posts.forEach((post) => fragment.append(buildPostItem(post)));
    postList.replaceChildren(fragment);
    emptyState.hidden = posts.length > 0;
    postCount.textContent = `총 ${posts.length}개`;
    renderCurrentView();
  }

  function validateForm() {
    const title = titleInput.value.trim();
    const content = contentInput.value.trim();
    clearFieldError(titleInput, titleError);
    clearFieldError(contentInput, contentError);
    if (!title) setFieldError(titleInput, titleError, "제목을 입력해 주세요.");
    if (!content) setFieldError(contentInput, contentError, "내용을 입력해 주세요.");
    if (!title || !content) {
      showStatus("제목과 내용을 확인해 주세요.", "error");
      (title ? contentInput : titleInput).focus();
      return null;
    }
    return { title, content };
  }

  async function loadPosts() {
    try {
      const data = await requestJson(API_URL);
      if (!Array.isArray(data.posts) || !data.posts.every(isValidPost)) {
        throw new Error("게시글 데이터를 읽지 못했습니다.");
      }
      posts = sortPostsByNewest(data.posts);
      serviceAvailable = true;
      updateStorageBadge();
      renderPosts();
    } catch (error) {
      console.error("게시글을 불러오지 못했습니다.", error);
      serviceAvailable = false;
      updateStorageBadge();
      showStatus("게시글을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", "error");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const values = validateForm();
    if (values === null) return;
    submitButton.disabled = true;
    try {
      const data = await requestJson(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!isValidPost(data.post)) throw new Error("등록 결과가 올바르지 않습니다.");
      posts = sortPostsByNewest([data.post, ...posts]);
      serviceAvailable = true;
      updateStorageBadge();
      renderPosts();
      form.reset();
      showStatus("게시글을 등록했습니다.");
      titleInput.focus();
    } catch (error) {
      console.error("게시글을 등록하지 못했습니다.", error);
      serviceAvailable = false;
      updateStorageBadge();
      showStatus(error.message || "게시글을 등록하지 못했습니다.", "error");
    } finally {
      submitButton.disabled = false;
    }
  }

  async function handleDelete(postId) {
    const post = posts.find((item) => item.id === postId);
    if (
      !post ||
      !window.confirm(
        `“${post.title}” 게시글을 삭제할까요?\n삭제한 글은 되돌릴 수 없습니다.`,
      )
    ) {
      return;
    }
    try {
      await requestJson(`${API_URL}/${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      posts = posts.filter((item) => item.id !== postId);
      serviceAvailable = true;
      updateStorageBadge();
      renderPosts();
      showStatus("게시글을 삭제했습니다.");
      boardTitle.focus();
    } catch (error) {
      console.error("게시글을 삭제하지 못했습니다.", error);
      serviceAvailable = false;
      updateStorageBadge();
      showStatus(error.message || "게시글을 삭제하지 못했습니다.", "error");
    }
  }

  form.addEventListener("submit", handleSubmit);
  titleInput.addEventListener("input", () => clearFieldError(titleInput, titleError));
  contentInput.addEventListener("input", () => clearFieldError(contentInput, contentError));
  postList.addEventListener("click", (event) => {
    const button = event.target.closest(".delete-button");
    if (button && postList.contains(button)) handleDelete(button.dataset.postId);
  });
  skipLink.addEventListener("click", () => {
    if (detailView.hidden) titleInput.focus();
    else if (detailCard.hidden) detailNotFound.focus();
    else detailTitle.focus();
  });
  window.addEventListener("hashchange", () => renderCurrentView({ moveFocus: true }));

  updateStorageBadge();
  loadPosts().then(() => renderCurrentView({ moveFocus: getDetailRoute().isDetail }));
})();
