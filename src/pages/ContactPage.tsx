import React, { useState } from 'react';
import { Check, Mail, MapPin, Phone } from 'lucide-react';
import { useKairoData } from '../context/KairoDataContext';
import { PageHeader } from '../components/PageHeader';
import { PageRoute } from '../types';

interface ContactPageProps {
  onNavigate?: (page: PageRoute) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ onNavigate }) => {
  const { submitRequest } = useKairoData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Hindi Dub Tip / Correction');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // anti-spam honeypot
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (trimmedMessage.length < 10) {
      setError('Please include at least 10 characters in your message.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await submitRequest({
        name: trimmedName,
        email: trimmedEmail,
        subject,
        message: trimmedMessage,
        website,
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send request right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 space-y-10">
      <PageHeader
        kicker="Editorial & Community Desk"
        title="Contact Us"
        description="Send verified Hindi dub updates, voice cast credits, event invitations, or feedback directly to the Kairo Anime India editorial team."
        onBackHome={onNavigate}
      />

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 space-y-5">
            <h2 className="font-editorial text-2xl font-semibold text-[#F5EFE6]">
              Indian Regional Desks
            </h2>
            <div className="space-y-4 text-sm text-[#D6C6B4]">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-[#C88A55] mt-1 shrink-0" />
                <div>
                  <div className="font-medium text-[#F5EFE6]">Editorial & News Tips</div>
                  <div className="text-xs text-[#B39B83]">editorial@kairoanime.in</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 text-[#C88A55] mt-1 shrink-0" />
                <div>
                  <div className="font-medium text-[#F5EFE6]">Studio & PR Desk</div>
                  <div className="text-xs text-[#B39B83]">studio-relations@kairoanime.in</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#C88A55] mt-1 shrink-0" />
                <div>
                  <div className="font-medium text-[#F5EFE6]">Community Chapters</div>
                  <div className="text-xs text-[#B39B83]">
                    Mumbai (Andheri West) · Bengaluru (Indiranagar) · New Delhi (Hauz Khas)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#F5EFE6]/10 bg-[#1B120E] p-6 space-y-2">
            <p className="text-xs font-mono text-[#C88A55]">Licensing Policy</p>
            <p className="text-sm leading-relaxed text-[#C7B5A1]">
              Kairo Anime India only lists officially licensed broadcasts and Indian theatrical screenings. Please do not submit unauthorized video links.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          {submitted ? (
            <div className="rounded-3xl border border-[#C88A55]/45 bg-[#221712] p-8 sm:p-10 space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C88A55] text-[#160F0C]">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="font-editorial text-3xl font-semibold text-[#F5EFE6]">
                Message received by Kairo Desk
              </h2>
              <p className="text-sm leading-relaxed text-[#C7B5A1]">
                Thank you for reaching out. Our editorial coordinators review community submissions and dubbing credit updates within 24 hours IST.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="min-h-[44px] rounded-xl bg-[#9E6B43] px-5 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:bg-[#B27A4E]"
              >
                Send Another Note
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-3xl border border-[#F5EFE6]/10 bg-[#221712] p-6 sm:p-8 space-y-4"
            >
              {/* Hidden honeypot field for automated spam filtering */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="contact-website">Leave this blank</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Your Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Siddharth Sharma"
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Inquiry Topic
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C88A55] focus:outline-none"
                >
                  <option>Hindi Dub Tip / Correction</option>
                  <option>Voice Actor / Studio Credit Submission</option>
                  <option>City Watch Party Collaboration</option>
                  <option>General Feedback</option>
                </select>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-[#C7B5A1] mb-1.5">
                  Message (min 10 characters)
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details, official announcement links, or chapter inquiry..."
                  className="w-full rounded-xl border border-[#F5EFE6]/15 bg-[#150E0B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#8A745F] focus:border-[#C88A55] focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E89B74]/40 bg-[#2C1814] px-4 py-2.5 text-xs text-[#F5C2A8]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-[#C88A55] px-6 py-3 text-sm font-semibold text-[#160F0C] hover:bg-[#D99B66] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
