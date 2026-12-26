"use client";

import { newMilestone, type MilestoneForm, type ReviewUnit } from "@/lib/escrow";

type Props = { milestones: MilestoneForm[]; onChange: (next: MilestoneForm[]) => void };

// The milestone editor shared by the new agreement page and the offer form in chat.
export default function MilestoneFields({ milestones, onChange }: Props) {
  const patch = (index: number, change: Partial<MilestoneForm>) =>
    onChange(milestones.map((m, i) => (i === index ? { ...m, ...change } : m)));

  return (
    <>
      {milestones.map((m, i) => (
        <div key={i} className="card">
          <div className="card-title">
            <h3>Milestone {i + 1}</h3>
            {milestones.length > 1 && (
              <button type="button" className="ghost" onClick={() => onChange(milestones.filter((_, j) => j !== i))}>
                Remove
              </button>
            )}
          </div>
          <label>
            Title
            <input value={m.title} maxLength={100} onChange={(e) => patch(i, { title: e.target.value })} placeholder="e.g. Logo design" />
          </label>
          <label>
            What counts as done (optional)
            <textarea
              value={m.description}
              maxLength={2000}
              rows={2}
              onChange={(e) => patch(i, { description: e.target.value })}
              placeholder="e.g. Three concepts, one final SVG"
            />
          </label>
          <div className="grid-2 mt-3.5">
            <label>
              Amount (USDC)
              <input value={m.amount} inputMode="decimal" onChange={(e) => patch(i, { amount: e.target.value })} placeholder="0.00" className="mono" />
            </label>
            <label>
              Delivery deadline
              <input type="datetime-local" value={m.deadline} onChange={(e) => patch(i, { deadline: e.target.value })} />
            </label>
          </div>
          <div className="grid-2 mt-3.5">
            <label>
              Review window
              <input value={m.review} inputMode="numeric" onChange={(e) => patch(i, { review: e.target.value })} className="mono" />
            </label>
            <label>
              Counted in
              <select value={m.reviewUnit} onChange={(e) => patch(i, { reviewUnit: e.target.value as ReviewUnit })}>
                <option value="days">Days</option>
                <option value="hours">Hours</option>
                <option value="minutes">Minutes (for a quick demo)</option>
              </select>
            </label>
          </div>
        </div>
      ))}
      {milestones.length < 20 && (
        <button type="button" className="ghost add-milestone" onClick={() => onChange([...milestones, newMilestone()])}>
          Add another milestone
        </button>
      )}
    </>
  );
}
