(() => {
  "use strict";

  const STORAGE_KEY = "my-board.posts.v1";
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

  let posts = [];
  let storageAvailable = true;

  function canEncodePostId(id) {
    try {
      encodeURIComponent(id);
      return true;
    } catch {
      return false;
    }
  }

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
      canEncodePostId(post.id) &&
      typeof post.title === "string" &&
      post.title.trim().length > 0 &&
      typeof post.content === "string" &&
      post.content.trim().length > 0 &&
      typeof post.createdAt === "string" &&
      !Number.isNaN(Date.parse(post.createdAt)) &&
      new Date(post.createdAt).toISOString() === post.createdAt
    );
  }

  function normalizeStoredPosts(value) {
    if (!Array.isArray(value)) {
      return null;
    }

    const ids = new Set();
    const normalized = [];

    for (const post of value) {
      if (!isValidPost(post) || ids.has(post.id)) {
        return null;
      }

      ids.add(post.id);
      normalized.push({
        id: post.id,
        title: post.title,
        content: post.content,
        createdAt: post.createdAt,
      });
    }

    return sortPostsByNewest(normalized);
  }

  function loadPosts() {
    let savedValue;

    try {
      savedValue = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.error("게시글을 불러오지 못했습니다.", error);
      return {
        items: [],
        message:
          "브라우저 저장소에 접근할 수 없습니다. 브라우저 설정을 확인한 뒤 다시 시도해 주세요.",
        tone: "error",
        storageAvailable: false,
      };
    }

    if (savedValue === null) {
      return {
        items: [],
        message: "",
        tone: "success",
        storageAvailable: true,
      };
    }

    try {
      const normalized = normalizeStoredPosts(JSON.parse(savedValue));

      if (normalized === null) {
        throw new TypeError("저장된 게시글 형식이 올바르지 않습니다.");
      }

      return {
        items: normalized,
        message: "",
        tone: "success",
        storageAvailable: true,
      };
    } catch (error) {
      console.warn("손상된 게시글 데이터를 무시했습니다.", error);
      return {
        items: [],
        message:
          "저장된 게시글 데이터를 읽을 수 없어 빈 목록으로 시작합니다. 새 글을 등록하면 손상된 데이터가 교체됩니다.",
        tone: "error",
        storageAvailable: true,
      };
    }
  }

  function savePosts(nextPosts) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPosts));
  }

  function createPostId() {
    if (typeof window.crypto?.randomUUID === "function") {
      return window.crypto.randomUUID();
    }

    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function showStatus(message, tone = "success") {
    appStatus.textContent = message;
    appStatus.dataset.tone = tone;
  }

  function updateStorageBadge() {
    storageBadge.dataset.state = storageAvailable ? "available" : "unavailable";
    storageBadge.textContent = storageAvailable ? "로컬 저장" : "저장 불가";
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
    titleLink.setAttribute("aria-label", `‘${post.title}’ 게시글 상세 보기`);
    title.append(titleLink);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.postId = post.id;
    deleteButton.textContent = "삭제";
    deleteButton.setAttribute("aria-label", `‘${post.title}’ 게시글 삭제`);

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

  function renderPosts() {
    const fragment = document.createDocumentFragment();

    for (const post of posts) {
      fragment.append(buildPostItem(post));
    }

    postList.replaceChildren(fragment);
    emptyState.hidden = posts.length > 0;
    postCount.textContent = `총 ${posts.length}개`;
    renderCurrentView();
  }

  function getDetailRoute() {
    const prefix = "#post/";
    const hash = window.location.hash;

    if (!hash.startsWith(prefix)) {
      return { isDetail: false, postId: null };
    }

    const encodedId = hash.slice(prefix.length);

    if (encodedId.length === 0) {
      return { isDetail: true, postId: null };
    }

    try {
      return { isDetail: true, postId: decodeURIComponent(encodedId) };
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
      detailView.setAttribute("aria-labelledby", "detail-title");
      detailCard.hidden = false;
      detailNotFound.hidden = true;

      if (moveFocus) {
        boardTitle.focus();
      }

      return;
    }

    const post = posts.find((item) => item.id === route.postId);

    if (post === undefined) {
      detailView.setAttribute("aria-labelledby", "detail-not-found-title");
      detailCard.hidden = true;
      detailNotFound.hidden = false;

      if (moveFocus) {
        detailNotFound.focus();
      }

      return;
    }

    detailCard.hidden = false;
    detailNotFound.hidden = true;
    detailView.setAttribute("aria-labelledby", "detail-title");
    detailTitle.textContent = post.title;
    detailContent.textContent = post.content;
    detailTime.dateTime = post.createdAt;
    detailTime.textContent = dateFormatter.format(new Date(post.createdAt));
    detailTime.title = new Date(post.createdAt).toLocaleString("ko-KR");

    if (moveFocus) {
      detailTitle.focus();
    }
  }

  function validateForm() {
    const title = titleInput.value.trim();
    const content = contentInput.value.trim();
    let firstInvalidField = null;

    clearFieldError(titleInput, titleError);
    clearFieldError(contentInput, contentError);

    if (title.length === 0) {
      setFieldError(titleInput, titleError, "제목을 입력해 주세요.");
      firstInvalidField = titleInput;
    }

    if (content.length === 0) {
      setFieldError(contentInput, contentError, "내용을 입력해 주세요.");
      firstInvalidField ??= contentInput;
    }

    if (firstInvalidField !== null) {
      showStatus("제목과 내용을 확인해 주세요.", "error");
      firstInvalidField.focus();
      return null;
    }

    return { title, content };
  }

  function handleSubmit(event) {
    event.preventDefault();

    const values = validateForm();

    if (values === null) {
      return;
    }

    const newPost = {
      id: createPostId(),
      title: values.title,
      content: values.content,
      createdAt: new Date().toISOString(),
    };

    try {
      const latestState = loadPosts();

      if (!latestState.storageAvailable) {
        throw new Error("브라우저 저장소에 접근할 수 없습니다.");
      }

      const nextPosts = sortPostsByNewest([newPost, ...latestState.items]);
      savePosts(nextPosts);
      storageAvailable = true;
      posts = nextPosts;
      renderPosts();
      updateStorageBadge();
      form.reset();
      clearFieldError(titleInput, titleError);
      clearFieldError(contentInput, contentError);
      showStatus("게시글이 등록되었습니다.");
      titleInput.focus();
    } catch (error) {
      console.error("게시글을 저장하지 못했습니다.", error);
      storageAvailable = false;
      updateStorageBadge();
      showStatus(
        "게시글을 저장하지 못했습니다. 브라우저 저장 공간과 설정을 확인해 주세요.",
        "error",
      );
    }
  }

  function focusAfterDeletion(deletedIndex) {
    const remainingButtons = postList.querySelectorAll(".delete-button");

    if (remainingButtons.length === 0) {
      boardTitle.focus();
      return;
    }

    const targetIndex = Math.min(deletedIndex, remainingButtons.length - 1);
    remainingButtons[targetIndex].focus();
  }

  function handleDelete(postId) {
    const deletedIndex = posts.findIndex((post) => post.id === postId);

    if (deletedIndex === -1) {
      return;
    }

    const post = posts[deletedIndex];
    const confirmed = window.confirm(
      `“${post.title}” 게시글을 삭제할까요?\n삭제한 글은 되돌릴 수 없습니다.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      const latestState = loadPosts();

      if (!latestState.storageAvailable) {
        throw new Error("브라우저 저장소에 접근할 수 없습니다.");
      }

      const latestDeletedIndex = latestState.items.findIndex(
        (item) => item.id === postId,
      );
      const nextPosts = latestState.items.filter((item) => item.id !== postId);
      savePosts(nextPosts);
      storageAvailable = true;
      posts = nextPosts;
      renderPosts();
      updateStorageBadge();
      showStatus("게시글이 삭제되었습니다.");
      focusAfterDeletion(
        latestDeletedIndex === -1 ? deletedIndex : latestDeletedIndex,
      );
    } catch (error) {
      console.error("게시글을 삭제하지 못했습니다.", error);
      storageAvailable = false;
      updateStorageBadge();
      showStatus(
        "게시글을 삭제하지 못했습니다. 브라우저 저장 공간과 설정을 확인해 주세요.",
        "error",
      );
    }
  }

  form.addEventListener("submit", handleSubmit);

  skipLink.addEventListener("click", () => {
    if (detailView.hidden) {
      titleInput.focus();
      return;
    }

    if (detailCard.hidden) {
      detailNotFound.focus();
      return;
    }

    detailTitle.focus();
  });

  titleInput.addEventListener("input", () => {
    if (titleInput.value.trim().length > 0) {
      clearFieldError(titleInput, titleError);
    }

    if (
      titleInput.value.trim().length > 0 &&
      contentInput.value.trim().length > 0 &&
      appStatus.textContent === "제목과 내용을 확인해 주세요."
    ) {
      showStatus("");
    }
  });

  contentInput.addEventListener("input", () => {
    if (contentInput.value.trim().length > 0) {
      clearFieldError(contentInput, contentError);
    }

    if (
      titleInput.value.trim().length > 0 &&
      contentInput.value.trim().length > 0 &&
      appStatus.textContent === "제목과 내용을 확인해 주세요."
    ) {
      showStatus("");
    }
  });

  postList.addEventListener("click", (event) => {
    const deleteButton = event.target.closest(".delete-button");

    if (deleteButton === null || !postList.contains(deleteButton)) {
      return;
    }

    handleDelete(deleteButton.dataset.postId);
  });

  window.addEventListener("hashchange", () => {
    renderCurrentView({ moveFocus: true });
  });

  const initialState = loadPosts();
  posts = initialState.items;
  storageAvailable = initialState.storageAvailable;
  renderPosts();
  renderCurrentView({ moveFocus: getDetailRoute().isDetail });
  updateStorageBadge();

  if (initialState.message.length > 0) {
    showStatus(initialState.message, initialState.tone);
  }
})();
