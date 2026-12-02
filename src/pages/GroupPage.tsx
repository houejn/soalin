import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createGroupComment,
  createGroupPost,
  getGroup,
  listGroupComments,
  listGroupPosts,
} from "../lib/db";
import { formatDateTime } from "../lib/format";
import { friendlyError, logError } from "../lib/errors";
import type { Group, GroupComment, GroupPost, UserProfile } from "../types";
import { EmptyState, ErrorState, Loading, Notice } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";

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

  return (
    <div className="group-comments">
      {comments.map((comment) => (
        <div className="group-comment" key={comment.id}>
          <Link className="small" to={`/u/${comment.authorHandle}`}>
            {comment.authorName}
          </Link>
          <span>{comment.body}</span>
        </div>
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
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const found = await getGroup(groupId);
      setGroup(found);
      if (found) setPosts(await listGroupPosts(found.id));
    } catch (loadError) {
      logError("group", loadError);
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const canPost = Boolean(
    profile && group && (profile.isAdmin || profile.uid === group.ownerUid),
  );

  async function submitPost(event: FormEvent) {
    event.preventDefault();
    if (!profile || !group || !body.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      await createGroupPost(profile, group.id, body);
      setBody("");
      await load();
    } catch (postError) {
      setNotice(friendlyError(postError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Memuat grup…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!group || !profile) return <EmptyState title="Grup tidak ditemukan" />;

  return (
    <div className="group-page">
      <PageHeading
        title={group.name}
        subtitle={
          <>
            {posts.length} postingan · {group.description || "Grup diskusi"} ·{" "}
            <Link to={`/u/${group.ownerHandle}`}>{group.ownerName}</Link>
          </>
        }
        actions={
          <Link className="small" to="/grup">
            Semua grup
          </Link>
        }
      />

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
          {notice ? <p className="form-error">{notice}</p> : null}
          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={busy}>
              Posting
            </button>
          </div>
        </form>
      ) : (
        <Notice kind="info">
          Hanya pembuat grup dan admin yang dapat membuat postingan. Kamu tetap
          bisa berkomentar.
        </Notice>
      )}

      {posts.length === 0 ? (
        <EmptyState title="Belum ada postingan" />
      ) : (
        <div className="group-posts">
          {posts.map((post) => (
            <article className="group-post" key={post.id}>
              <header>
                <Link to={`/u/${post.authorHandle}`}>{post.authorName}</Link>
                <span className="muted small">
                  {formatDateTime(post.createdAt)}
                </span>
              </header>
              <p>{post.body}</p>
              <PostComments group={group} post={post} profile={profile} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
