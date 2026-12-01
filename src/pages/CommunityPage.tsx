import React, { useMemo, useState } from 'react';
import { ArrowBigUp, Crown, Lock, MessageSquare, Send, Sparkles } from 'lucide-react';
import { INITIAL_COMMUNITY_POSTS } from '../data/kairoData';
import { CommunityPost, MembershipTierId, PageRoute, UserAccount } from '../types';
import { PageHeader } from '../components/PageHeader';
import { AdPlacement } from '../components/AdPlacement';
import { MembershipBadge } from '../components/MembershipBadge';
import {
  getEffectiveMembershipTier,
  hasExclusiveCommunityAccess,
} from '../utils/membership';

interface CommunityPageProps {
  user: UserAccount | null;
  onOpenAuth: () => void;
  onNavigate?: (page: PageRoute) => void;
}

export const CommunityPage: React.FC<CommunityPageProps> = ({
  user,
  onOpenAuth,
  onNavigate,
}) => {
  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_COMMUNITY_POSTS);
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [upvotedIds, setUpvotedIds] = useState<string[]>([]);

  const [pollChoice, setPollChoice] = useState<string | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, number>>({
    'Crimson Chai Chronicles': 142,
    'Astral Monsoon': 98,
    'Kagura Express 1924': 116,
    'Velvet Takt: Conservatory': 74,
  });

  const [cityPollChoice, setCityPollChoice] = useState<string | null>(null);
  const [cityPollVotes, setCityPollVotes] = useState<Record<string, number>>({
    'Mumbai & Pune': 84,
    'Delhi NCR': 71,
    'Bengaluru & Chennai': 93,
    'Kolkata & Jaipur': 52,
  });

  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState<CommunityPost['topic']>('Hindi Dubs');
  const [newBody, setNewBody] = useState('');
  const [postError, setPostError] = useState('');
  const [lastSubmitAt, setLastSubmitAt] = useState<number>(0);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentError, setCommentError] = useState<Record<string, string>>({});
  const [postTiers, setPostTiers] = useState<Record<string, MembershipTierId>>({
    'post-1': 'plus',
    'post-2': 'pro',
  });
  const [vipRsvped, setVipRsvped] = useState(false);
  const [vipPollPick, setVipPollPick] = useState<string | null>(null);

  const effectiveTier = getEffectiveMembershipTier(user);
  const hasVipLounge = hasExclusiveCommunityAccess(user);

  const topics = ['All', 'Hindi Dubs', 'Episode Talk', 'Meetups & Cons', 'Recommendations'];

  const filteredPosts = useMemo(() => {
    if (topicFilter === 'All') return posts;
    return posts.filter((p) => p.topic === topicFilter);
  }, [posts, topicFilter]);

  const handleToggleUpvote = (id: string) => {
    const already = upvotedIds.includes(id);
    setUpvotedIds((prev) => (already ? prev.filter((x) => x !== id) : [...prev, id]));
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, upvotes: p.upvotes + (already ? -1 : 1) } : p))
    );
  };

  const handleVotePoll = (option: string) => {
    if (pollChoice === option) return;
    setPollVotes((prev) => {
      const next = { ...prev };
      if (pollChoice) next[pollChoice] = Math.max(0, next[pollChoice] - 1);
      next[option] = (next[option] || 0) + 1;
      return next;
    });
    setPollChoice(option);
  };

  const handleVoteCityPoll = (option: string) => {
    if (cityPollChoice === option) return;
    setCityPollVotes((prev) => {
      const next = { ...prev };
      if (cityPollChoice) next[cityPollChoice] = Math.max(0, next[cityPollChoice] - 1);
      next[option] = (next[option] || 0) + 1;
      return next;
    });
    setCityPollChoice(option);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const body = newBody.trim();
    const now = Date.now();
    if (now - lastSubmitAt < 3000) {
      setPostError('Please wait a couple seconds before posting again.');
      return;
    }
    if (title.length < 4) {
      setPostError('Thread headline must be at least 4 characters long.');
      return;
    }
    if (body.length < 10) {
      setPostError('Please write at least 10 characters in your discussion body.');
      return;
    }

    setPostError('');
    setLastSubmitAt(now);
    const created: CommunityPost = {
      id: `post-${now}`,
      topic: newTopic,
      title,
      author: user ? user.name : 'Guest Member',
      city: user ? user.city : 'India',
      createdAt: 'Just now',
      body,
      upvotes: 1,
      comments: [],
    };
    setPosts((prev) => [created, ...prev]);
    if (effectiveTier !== 'free') {
      setPostTiers((prev) => ({ ...prev, [created.id]: effectiveTier }));
    }
    setUpvotedIds((prev) => [...prev, created.id]);
    setNewTitle('');
    setNewBody('');
  };

  const handleAddComment = (postId: string) => {
    const text = (commentInputs[postId] || '').trim();
    const now = Date.now();
    if (now - lastSubmitAt < 3000) {
      setCommentError((prev) => ({
        ...prev,
        [postId]: 'Please wait a moment before sending another reply.',
      }));
      return;
    }
    if (text.length < 2) {
      setCommentError((prev) => ({
        ...prev,
        [postId]: 'Reply must be at least 2 characters.',
      }));
      return;
    }
    setCommentError((prev) => ({ ...prev, [postId]: '' }));
    setLastSubmitAt(now);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${now}`,
                  author: user ? user.name : 'Guest Member',
                  city: user ? user.city : 'India',
                  createdAt: 'Just now',
                  text,
                },
              ],
            }
          : p
      )
    );
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
  };

  const totalPollVotes = Object.values(pollVotes).reduce((sum, n) => sum + n, 0);
  const totalCityVotes = Object.values(cityPollVotes).reduce((sum, n) => sum + n, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-10">
      <PageHeader
        kicker="India Chapters & Threads"
        title="Kairo Community Lounge"
        description="Discuss Hindi dub adaptations, organize local city watch parties, and vote in seasonal community polls."
        onBackHome={onNavigate}
        action={
          !user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl bg-[#C88A55] px-4 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors"
            >
              Sign In to Post with Your Name
            </button>
          ) : undefined
        }
      />

      {onNavigate && <AdPlacement placement="community" onNavigate={onNavigate} />}

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Main Feed */}
        <div className="lg:col-span-8 space-y-6">
          {/* Topic Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {topics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setTopicFilter(topic)}
                className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                  topicFilter === topic
                    ? 'bg-[#C88A55] text-[#160F0C]'
                    : 'border border-[#F5EFE6]/15 bg-[#201510] text-[#E6D9C7] hover:border-[#C88A55]'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>

          {/* New Post Composer */}
          <form
            onSubmit={handleCreatePost}
            noValidate
            className="rounded-2xl border border-[#F5EFE6]/10 bg-[#201510] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                Start a Discussion
              </h2>
              <select
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value as CommunityPost['topic'])}
                className="min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3 py-1.5 text-xs text-[#F5EFE6]"
              >
                <option value="Hindi Dubs">Hindi Dubs</option>
                <option value="Episode Talk">Episode Talk</option>
                <option value="Meetups & Cons">Meetups & Cons</option>
                <option value="Recommendations">Recommendations</option>
              </select>
            </div>

            <input
              type="text"
              maxLength={140}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Thread headline..."
              className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
            />
            <textarea
              rows={3}
              maxLength={1200}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share your thoughts with Indian anime fans..."
              className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
            />
            {postError && (
              <p role="alert" className="text-xs text-[#F5C2A8]">
                {postError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#A8927B]">
                Posting as {user ? `${user.name} (${user.city})` : 'Guest Member'}
              </span>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#9E6B43] px-5 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:bg-[#B27A4E] transition-colors"
              >
                Publish Thread
              </button>
            </div>
          </form>

          {/* Threads */}
          <div className="space-y-4">
            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-8 text-center space-y-3">
                <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                  No Discussions in “{topicFilter}” Yet
                </h3>
                <p className="text-sm text-[#C7B5A1]">
                  Start a new thread above or view all topics across Indian chapters.
                </p>
                <button
                  type="button"
                  onClick={() => setTopicFilter('All')}
                  className="min-h-[44px] rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                >
                  View All Topics
                </button>
              </div>
            ) : (
              filteredPosts.map((post) => {
                const upvoted = upvotedIds.includes(post.id);
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#F5EFE6]/10 bg-[#221712] p-5 sm:p-6 space-y-4"
                  >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C88A55]">
                        <span>{post.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.author} ({post.city})</span>
                        {postTiers[post.id] && postTiers[post.id] !== 'free' && (
                          <MembershipBadge tier={postTiers[post.id]} compact />
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{post.createdAt}</span>
                      </div>
                      <h3 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
                        {post.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleUpvote(post.id)}
                      className={`min-h-[44px] inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-mono tabular-nums transition-colors shrink-0 ${
                        upvoted
                          ? 'border-[#C88A55] bg-[#C88A55] text-[#160F0C]'
                          : 'border-[#F5EFE6]/15 bg-[#17100C] text-[#F5EFE6] hover:border-[#C88A55]'
                      }`}
                    >
                      <ArrowBigUp className="h-4 w-4" fill={upvoted ? 'currentColor' : 'none'} />
                      <span>{post.upvotes}</span>
                    </button>
                  </div>

                  <p className="text-sm leading-relaxed text-[#D6C6B4]">{post.body}</p>

                  {/* Comments */}
                  <div className="space-y-3 border-t border-[#F5EFE6]/10 pt-4">
                    <div className="flex items-center gap-1.5 text-xs text-[#A8927B]">
                      <MessageSquare className="h-3.5 w-3.5 text-[#C88A55]" />
                      <span>{post.comments.length} Replies</span>
                    </div>

                    {post.comments.map((c) => (
                      <div key={c.id} className="rounded-xl bg-[#17100C] px-4 py-3 text-sm">
                        <div className="text-xs font-mono text-[#C88A55]">
                          {c.author} · {c.city} · {c.createdAt}
                        </div>
                        <p className="mt-1 text-[#E6D9C7]">{c.text}</p>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Write a reply..."
                        className="flex-1 min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#17100C] px-3.5 py-2 text-xs text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post.id)}
                        aria-label="Send reply"
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#2E2018] border border-[#F5EFE6]/15 px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55]"
                      >
                        <Send className="h-3.5 w-3.5 text-[#C88A55]" />
                        <span>Reply</span>
                      </button>
                    </div>
                    {commentError[post.id] && (
                      <p role="alert" className="text-[11px] text-[#F5C2A8]">
                        {commentError[post.id]}
                      </p>
                    )}
                  </div>
                </article>
                );
              })
            )}
          </div>
        </div>

        {/* Sidebar Polls */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 space-y-4">
            <p className="text-xs font-mono text-[#C88A55]">Weekly Poll</p>
            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Favorite Hindi Dub Performance This Season?
            </h2>
            <div className="space-y-2.5">
              {Object.entries(pollVotes).map(([option, count]) => {
                const pct = Math.round((count / totalPollVotes) * 100);
                const selected = pollChoice === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleVotePoll(option)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#C88A55] bg-[#C88A55]/15'
                        : 'border-[#F5EFE6]/10 bg-[#17100C] hover:border-[#C88A55]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#F5EFE6]">
                      <span>{option}</span>
                      <span className="font-mono tabular-nums text-[#E6B88A]">{pct}%</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#2A1C16] overflow-hidden">
                      <div className="h-full rounded-full bg-[#C88A55]" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-mono text-[#A8927B] tabular-nums">
              {totalPollVotes} total community votes
            </p>
          </div>

          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 space-y-4">
            <p className="text-xs font-mono text-[#C88A55]">Chapter Poll</p>
            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Where Should Our Next Winter Watch Party Be Hosted?
            </h2>
            <div className="space-y-2.5">
              {Object.entries(cityPollVotes).map(([option, count]) => {
                const pct = Math.round((count / totalCityVotes) * 100);
                const selected = cityPollChoice === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleVoteCityPoll(option)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#C88A55] bg-[#C88A55]/15'
                        : 'border-[#F5EFE6]/10 bg-[#17100C] hover:border-[#C88A55]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#F5EFE6]">
                      <span>{option}</span>
                      <span className="font-mono tabular-nums text-[#E6B88A]">{pct}%</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#2A1C16] overflow-hidden">
                      <div className="h-full rounded-full bg-[#9E6B43]" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-mono text-[#A8927B] tabular-nums">
              {totalCityVotes} chapter votes
            </p>
          </div>

          {/* Exclusive Plus / Pro Community Features */}
          <div className="rounded-3xl border border-[#C88A55]/35 bg-gradient-to-b from-[#2A1B14] to-[#1F140F] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E6B88A]">
                <Crown className="h-4 w-4 text-[#C88A55]" />
                <span>Plus &amp; Pro Lounge</span>
              </div>
              {hasVipLounge ? (
                <MembershipBadge tier={effectiveTier} compact />
              ) : (
                <Lock className="h-4 w-4 text-[#A8927B]" />
              )}
            </div>

            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Early Screening Priority &amp; Patron Picks
            </h2>

            {hasVipLounge ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#D6C6B4]">
                  Unlocked with your {effectiveTier.toUpperCase()} demo membership. Reserve a priority seat for the next regional screening and vote on next month’s editorial dossier.
                </p>
                <button
                  type="button"
                  onClick={() => setVipRsvped((prev) => !prev)}
                  className={`min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    vipRsvped
                      ? 'bg-[#C88A55] text-[#160F0C]'
                      : 'border border-[#C88A55]/50 bg-[#17100C] text-[#E6B88A] hover:bg-[#C88A55] hover:text-[#160F0C]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {vipRsvped
                      ? 'Priority Screening Seat Reserved (Demo)'
                      : 'Claim Priority Meetup RSVP (Demo)'}
                  </span>
                </button>

                <div className="pt-2 border-t border-[#F5EFE6]/10 space-y-2">
                  <div className="text-[11px] font-mono text-[#C88A55]">
                    Early Editorial Poll (Plus/Pro Only)
                  </div>
                  {[
                    'Behind the Scenes: Mumbai Dubbing Directors',
                    'Hindi Localization History (1998–2026)',
                  ].map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setVipPollPick(item)}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                        vipPollPick === item
                          ? 'border-[#C88A55] bg-[#C88A55]/15 text-[#F5EFE6]'
                          : 'border-[#F5EFE6]/10 bg-[#150E0B] text-[#C7B5A1] hover:border-[#C88A55]/40'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#B39B83]">
                  Plus and Pro members unlock priority city watch-party RSVPs, early editorial topic polls, and highlighted thread badges.
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('membership')}
                    className="min-h-[42px] w-full rounded-xl bg-[#C88A55] px-4 py-2 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66]"
                  >
                    Compare Plus &amp; Pro Plans
                  </button>
                )}
              </div>
            )}
          </div>

          {onNavigate && (
            <div className="hidden lg:block">
              <AdPlacement placement="desktop_sidebar" variant="sidebar" onNavigate={onNavigate} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
