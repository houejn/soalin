import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createGroupComment,
  createGroupPost,
  getGroup,
  isGroupMember,
  joinGroup,
  listGroupComments,
  listGroupMembers,
  listGroupPosts,
  updateGroupSettings,
} from "../lib/db";
import { createAvatarDataUrl } from "../lib/avatar";
import { formatDateTime } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import { imageFileToDataUrl } from "../lib/image";
import type {
  Group,
  GroupComment,
  GroupMember,
  GroupPost,
  UserProfile,
} from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

function CommentTree({
  comment,
  all,
  group,
  post,
  profile,
  depth,
  replyTo,
  replyBody,
  busy,
  onReply,
  onReplyBody,
  onReplySubmit,
}: {
  comment: GroupComment;
  all: GroupComment[];
  group: Group;
  post: GroupPost;
  profile: UserProfile;
  depth: number;
  replyTo: string;
  replyBody: string;
  busy: boolean;
  onReply: (id: string) => void;
  onReplyBody: (value: string) => void;
  onReplySubmit: (event: FormEvent) => void;
}) {
  const replies = all.filter((item) => item.parentId === comment.id);
  return (
    <div className={`group-comment depth-${Math.min(depth, 3)}`}>
      <div className="comment-meta">
        <Link to={`/u/${comment.authorHandle}`}>
          <img
            className="comment-avatar"
            src={comment.photoURL || createAvatarDataUrl(comment.authorName)}
            alt=""
          />
          {comment.authorName}
        </Link>
        <span>{formatDateTime(comment.createdAt)}</span>
      </div>
      <p>{comment.body}</p>
      <button
        type="button"
        className="link-button comment-reply"
        onClick={() => onReply(comment.id)}
      >
        Balas
      </button>
      {replyTo === comment.id ? (
        <form className="group-comment-form nested" onSubmit={onReplySubmit}>
          <input
            value={replyBody}
            onChange={(event) => onReplyBody(event.target.value)}
            placeholder="Balas komentar…"
            maxLength={2000}
            disabled={busy}
            autoFocus
          />
          <button className="button button-small" type="submit" disabled={busy}>
            Kirim
          </button>
        </form>
      ) : null}
      {replies.map((reply) => (
        <CommentTree
          key={reply.id}
          comment={reply}
          all={all}
          group={group}
          post={post}
          profile={profile}
          depth={depth + 1}
          replyTo={replyTo}
          replyBody={replyBody}
          busy={busy}
          onReply={onReply}
          onReplyBody={onReplyBody}
          onReplySubmit={onReplySubmit}
        />
      ))}
    </div>
  );
}

function PostComments({
  group,
  post,
  profile,
}: {
  group: Group;
  post: GroupPost;
  profile: UserProfile;
}) {
  const [comments, setComments] = useState<GroupComment[]>([]);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setComments(await listGroupComments(group.id, post.id));
    } catch (loadError) {
      logError("group-comments", loadError);
    }
  }, [group.id, post.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError("");
    try {
      await createGroupComment(profile, group.id, post.id, body);
      setBody("");
      await load();
    } catch (commentError) {
      setError(friendlyError(commentError));
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(event: FormEvent) {
    event.preventDefault();
    if (!replyTo || !replyBody.trim()) return;
    setBusy(true);
    setError("");
    try {
      await createGroupComment(
        profile,
        group.id,
        post.id,
        replyBody,
        replyTo,
      );
      setReplyTo("");
      setReplyBody("");
      await load();
    } catch (commentError) {
      setError(friendlyError(commentError));
    } finally {
      setBusy(false);
    }
  }

  const roots = comments.filter((comment) => !comment.parentId);

  return (
    <div className="group-comments">
      {roots.map((comment) => (
        <CommentTree
          key={comment.id}
          comment={comment}
          all={comments}
          group={group}
          post={post}
          profile={profile}
          depth={0}
          replyTo={replyTo}
          replyBody={replyBody}
          busy={busy}
          onReply={(id) => {
            setReplyTo(id);
            setReplyBody("");
          }}
          onReplyBody={setReplyBody}
          onReplySubmit={submitReply}
        />
      ))}
      <form className="group-comment-form" onSubmit={submit}>
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Tulis komentar…"
          maxLength={2000}
          disabled={busy}
        />
        <button className="button button-small" type="submit" disabled={busy}>
          Kirim
        </button>
      </form>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}

export function GroupPage() {
  const { groupId = "" } = useParams();
  const { profile } = useAuth();
  const [group, setGroup] = useState<Group | null>(null);
  const [posts, setPosts] = useState<GroupPost[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [member, setMember] = useState(false);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [postPolicy, setPostPolicy] = useState<"admin" | "members">("admin");
  const [visibility, setVisibility] = useState<"public" | "private">("public");

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      const found = await getGroup(groupId);
      setGroup(found);
      if (found) {
        const [groupPosts, groupMembers, membership] = await Promise.all([
          listGroupPosts(found.id),
          listGroupMembers(found.id),
          isGroupMember(found.id, profile.uid),
        ]);
        setPosts(groupPosts);
        setMembers(groupMembers);
        setMember(membership);
        setPostPolicy(found.postPolicy);
        setVisibility(found.visibility);
      }
    } catch (loadError) {
      logError("group", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [groupId, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOwner = Boolean(profile && group && profile.uid === group.ownerUid);
  const canManage = Boolean(profile && (profile.isAdmin || isOwner));
  const canPost = Boolean(
    profile &&
      group &&
      (canManage || (group.postPolicy === "members" && member)),
  );
  const privateBlocked = Boolean(
    group &&
      group.visibility === "private" &&
      profile &&
      !member &&
      !isOwner &&
      !profile.isAdmin,
  );

  async function uploadImages(files: FileList | null) {
    if (!files) return;
    try {
      const next: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        next.push(await imageFileToDataUrl(file, 720));
      }
      setImages((current) => [...current, ...next].slice(0, 9));
    } catch (uploadError) {
      setNotice(friendlyError(uploadError));
    }
  }

  async function submitPost(event: FormEvent) {
    event.preventDefault();
    if (!profile || !group) return;
    setBusy(true);
    setNotice("");
    try {
      await createGroupPost(profile, group.id, body, images);
      setBody("");
      setImages([]);
      await load();
    } catch (postError) {
      setNotice(friendlyError(postError));
    } finally {
      setBusy(false);
    }
  }

  async function join() {
    if (!profile || !group) return;
    setBusy(true);
    try {
      await joinGroup(profile, group);
      await load();
    } catch (joinError) {
      setNotice(friendlyError(joinError));
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!group) return;
    setBusy(true);
    try {
      await updateGroupSettings(group, {
        name: group.name,
        description: group.description,
        photoURL: group.photoURL,
        visibility,
        postPolicy,
      });
      setShowSettings(false);
      await load();
    } catch (settingsError) {
      setNotice(friendlyError(settingsError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat grup…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!group || !profile) return <EmptyState title="Grup tidak ditemukan" />;
  if (privateBlocked) {
    return (
      <Notice kind="warning" title="Grup privat">
        Hanya anggota grup yang dapat melihat isi grup ini.{" "}
        <Link to="/grup">Kembali ke daftar grup</Link>.
      </Notice>
    );
  }

  return (
    <div className="group-page">
      <PageHeading
        title={group.name}
        subtitle={
          <>
            {group.visibility === "private" ? "Privat" : "Publik"} ·{" "}
            {group.memberCount} anggota ·{" "}
            <Link to={`/u/${group.ownerHandle}`}>{group.ownerName}</Link>
          </>
        }
        actions={
          <>
            {canManage ? (
              <button
                type="button"
                className="button button-small"
                onClick={() => setShowSettings((value) => !value)}
              >
                Pengaturan grup
              </button>
            ) : null}
            <Link className="small" to="/grup">
              Semua grup
            </Link>
          </>
        }
      />

      <div className="group-profile">
        <img
          className="group-photo"
          src={group.photoURL || createAvatarDataUrl(group.name)}
          alt=""
        />
        <p>{group.description || "Grup diskusi."}</p>
        {!member && group.visibility === "public" ? (
          <button
            type="button"
            className="button button-small"
            onClick={() => void join()}
            disabled={busy}
          >
            Gabung grup
          </button>
        ) : null}
      </div>

      {showSettings ? (
        <form className="form-page group-settings" onSubmit={saveSettings}>
          <div className="form-grid">
            <label className="field">
              <span>Visibilitas</span>
              <select
                value={visibility}
                onChange={(event) =>
                  setVisibility(event.target.value as "public" | "private")
                }
              >
                <option value="public">Publik</option>
                <option value="private">Privat</option>
              </select>
            </label>
            <label className="field">
              <span>Yang boleh posting</span>
              <select
                value={postPolicy}
                onChange={(event) =>
                  setPostPolicy(event.target.value as "admin" | "members")
                }
              >
                <option value="members">Semua anggota</option>
                <option value="admin">Hanya admin grup</option>
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={busy}>
              Simpan
            </button>
          </div>
        </form>
      ) : null}

      <div className="group-members">
        <span className="small muted">Anggota</span>
        <div className="member-list">
          {members.map((item) => (
            <Link to={`/u/${item.handle}`} key={item.id} className="member-chip">
              <img
                src={item.photoURL || createAvatarDataUrl(item.name)}
                alt=""
              />
              {item.name}
            </Link>
          ))}
        </div>
      </div>

      {canPost ? (
        <form className="form-page group-post-form" onSubmit={submitPost}>
          <label className="field">
            <span>Tulis postingan</span>
            <textarea
              rows={4}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={5000}
              disabled={busy}
              placeholder="Bagikan sesuatu ke grup."
            />
          </label>
          <label className="field">
            <span>Gambar (bisa lebih dari satu)</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => void uploadImages(event.target.files)}
            />
          </label>
          {images.length > 0 ? (
            <div className="group-image-preview">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={`${image.slice(0, 18)}-${index}`}
                  onClick={() =>
                    setImages((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                  title="Hapus gambar"
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          ) : null}
          {notice ? <p className="form-error">{notice}</p> : null}
          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={busy}>
              Posting
            </button>
          </div>
        </form>
      ) : (
        <Notice kind="info">
          {group.postPolicy === "admin"
            ? "Hanya admin grup yang dapat membuat postingan. Kamu tetap bisa berkomentar."
            : "Gabung grup untuk ikut memposting. Kamu tetap bisa berkomentar."}
        </Notice>
      )}

      {posts.length === 0 ? (
        <EmptyState title="Belum ada postingan" />
      ) : (
        <div className="group-posts">
          {posts.map((post) => (
            <article className="group-thread" key={post.id}>
              <header className="group-post-head">
                <Link to={`/u/${post.authorHandle}`}>{post.authorName}</Link>
                <span className="muted small">
                  {formatDateTime(post.createdAt)}
                </span>
              </header>
              {post.body ? <p className="group-post-body">{post.body}</p> : null}
              {post.images.length > 0 ? (
                <div
                  className={`group-collage count-${Math.min(post.images.length, 4)}`}
                >
                  {post.images.map((image, index) => (
                    <img src={image} alt="" key={`${post.id}-${index}`} />
                  ))}
                </div>
              ) : null}
              <PostComments group={group} post={post} profile={profile} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
