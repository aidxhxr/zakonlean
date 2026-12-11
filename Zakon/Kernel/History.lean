import Zakon.Kernel.Text
/-!
# Articles, the instruments that changed them, and time

An article is its text of 1993 (if it existed then), a list of dated edits, and the
text in force today. `Article.ok` runs the edits and asks whether they lead from the
first to the last. Each edit must find the exact bytes it claims to remove, in the
place it claims to find them.

The Constitution itself says who may change it and how, and the three ways leave
different marks, so every edit records the instrument that made it:

* a Law on Amendment to the Constitution, under article 136, for chapters 3 to 8;
* a federal constitutional law admitting or forming a subject, under article 137 part 1,
  which changes the list in article 65;
* a decree of the President entering a subject's new name into article 65, under
  article 137 part 2.

Chapters 1, 2 and 9 can be revised only by a Constitutional Assembly (article 135).
No instrument of that kind exists, so there is no constructor for it.

Days are numbers written yyyymmdd, so 4 July 2020 is `20200704`.
-/

namespace Zakon

abbrev Day := Nat

/-- 12 December 1993, the day of the nationwide vote. -/
def adoption : Day := 19931212
/-- 25 December 1993, official publication, from which the Constitution is in force
(Section Two, point 1). -/
def commencement : Day := 19931225

inductive Kind where
  | amendment
  | admission
  | renaming
  deriving DecidableEq, Repr

structure Law where
  id : String
  kind : Kind
  title : String
  signed : Day
  inforce : Day
  /-- the instrument's text as published, folded to letters and digits -/
  words : Text

instance : Repr Law := ⟨fun l _ => l.id⟩

inductive Op where
  | create (new : Text)
  | splice (pos : Nat) (old new : Text)
  | omit
  deriving Repr, DecidableEq

structure Edit where
  law : Law
  /-- where in the instrument, e.g. "ст. 1 п. 12" -/
  sec : String
  /-- where in the article, e.g. "ч. 3" -/
  place : String
  day : Day
  op : Op
  /-- where the inserted words stand in the instrument's folded text, when they do -/
  quote : Option Nat
  deriving Repr

def Op.run : Op → Option Text → Option (Option Text)
  | .create new, none => bif Nat.blt new.code (256 ^ new.len) then some (some new) else none
  | .splice i old new, some t =>
    bif t.has i old && Nat.blt new.code (256 ^ new.len) then some (some (t.splice i old.len new)) else none
  | .omit, some _ => some none
  | _, _ => none

/-- An accepted splice replaces `old` by `new` and touches nothing else. -/
theorem Op.run_splice {i : Nat} {old new t u : Text} (h : (Op.splice i old new).run (some t) = some (some u)) :
    (t.bytes.drop i).take old.len = old.bytes ∧
    u.bytes = t.bytes.take i ++ new.bytes ++ t.bytes.drop (i + old.len) := by
  cases hb : (t.has i old && Nat.blt new.code (256 ^ new.len)) with
  | false => simp [Op.run, hb] at h
  | true =>
    simp only [Op.run, hb, Bool.cond_true, Option.some.injEq] at h
    rw [Bool.and_eq_true] at hb
    subst h
    refine ⟨Text.has_sound hb.1, Text.splice_bytes ?_ (Nat.le_of_ble_eq_true hb.2)⟩
    have h1 := hb.1
    simp only [Text.has, Bool.and_eq_true] at h1
    exact Nat.le_of_ble_eq_true h1.1

def Op.inserted : Op → Text
  | .create t => t
  | .splice _ _ t => t
  | .omit => Text.empty

/-- The words the edit puts in are the instrument's words: folded, they stand in the
instrument's folded text at the recorded place. -/
def Edit.quoted (e : Edit) : Bool :=
  match e.quote with
  | some i => e.law.words.has i e.op.inserted.trimNl.fold
  | none => false

/-- Takes words out and puts none in. -/
def Edit.strikes (e : Edit) : Bool := Nat.beq e.op.inserted.len 0

structure Article where
  id : String
  /-- 0 for the preamble, 1 to 9 for the chapters, 10 for Section Two -/
  chapter : Nat
  adopted : Option Text
  edits : List Edit
  today : Option Text

def replay : List Edit → Day → Option Text → Option (Option Text)
  | [], _, t => some t
  | e :: es, d, t =>
    bif Nat.ble d e.day then (match e.op.run t with | some u => replay es e.day u | none => none) else none

def sameText : Option Text → Option Text → Bool
  | none, none => true
  | some a, some b => Nat.beq a.len b.len && Nat.beq a.code b.code
  | _, _ => false

theorem sameText_eq {a b : Option Text} (h : sameText a b = true) : a = b := by
  cases a <;> cases b <;> simp_all [sameText]
  rename_i a b
  cases a; cases b
  simp_all

namespace Article

/-- The 1993 text and every edit, in order, give today's text. -/
def ok (a : Article) : Bool :=
  match replay a.edits 0 a.adopted with
  | some t => sameText t a.today
  | none => false

theorem ok_sound {a : Article} (h : a.ok = true) : replay a.edits 0 a.adopted = some a.today := by
  unfold ok at h
  split at h
  · rename_i t ht; rw [ht, sameText_eq h]
  · cases h

def upTo (a : Article) (d : Day) : List Edit := a.edits.filter (fun e => Nat.ble e.day d)

/-- The words of the article on a day; `none` if it did not exist. -/
def on (a : Article) (d : Day) : Option Text := (replay (a.upTo d) 0 a.adopted).getD none

theorem on_of_settled {a : Article} {d : Day} (h : a.ok = true) (hd : ∀ e ∈ a.edits, e.day ≤ d) : a.on d = a.today := by
  have : a.upTo d = a.edits := by
    unfold upTo
    rw [List.filter_eq_self]
    intro e he
    exact Nat.ble_eq_true_of_le (hd e he)
  unfold on
  rw [this, ok_sound h]; rfl

theorem on_of_untouched {a : Article} {d : Day} (hd : ∀ e ∈ a.edits, d < e.day) : a.on d = a.adopted := by
  have : a.upTo d = [] := by
    unfold upTo
    rw [List.filter_eq_nil_iff]
    intro e he hb
    exact absurd (Nat.le_of_ble_eq_true hb) (Nat.not_le_of_lt (hd e he))
  unfold on
  rw [this]; rfl

/-- The words `q` stand somewhere in the article on day `d`. -/
def speaks (a : Article) (d : Day) (q : Text) : Bool :=
  match a.on d with
  | some t => t.contains q
  | none => false

def untouched (a : Article) : Bool := a.edits.isEmpty

end Article

/-! ## Who wrote each word

`blame` follows every run of bytes back to where it came from: source `0` is the
text of 1993, source `k+1` is the `k`-th edit. -/

structure Run where
  src : Nat
  pos : Nat
  len : Nat
  deriving Repr, DecidableEq

def takeRuns : Nat → List Run → List Run
  | 0, _ => []
  | _, [] => []
  | n, r :: rs => bif Nat.ble r.len n then r :: takeRuns (n - r.len) rs else [⟨r.src, r.pos, n⟩]

def dropRuns : Nat → List Run → List Run
  | 0, rs => rs
  | _, [] => []
  | n, r :: rs => bif Nat.ble r.len n then dropRuns (n - r.len) rs else ⟨r.src, r.pos + n, r.len - n⟩ :: rs

def blameGo : List Edit → Nat → List Run → List Run
  | [], _, rs => rs
  | e :: es, k, rs =>
    match e.op with
    | .create new => blameGo es (k + 1) [⟨k, 0, new.len⟩]
    | .splice i old new =>
      blameGo es (k + 1) (takeRuns i rs ++ (bif Nat.beq new.len 0 then [] else [⟨k, 0, new.len⟩]) ++ dropRuns (i + old.len) rs)
    | .omit => blameGo es (k + 1) []

def Article.blame (a : Article) : List Run :=
  blameGo a.edits 1 (match a.adopted with | some t => [⟨0, 0, t.len⟩] | none => [])

def nthInserted : List Edit → Nat → Text
  | [], _ => Text.empty
  | e :: _, 0 => e.op.inserted
  | _ :: es, k + 1 => nthInserted es k

def Article.fetch (a : Article) (r : Run) : Text :=
  match r.src with
  | 0 => (a.adopted.getD Text.empty).slice r.pos r.len
  | k + 1 => (nthInserted a.edits k).slice r.pos r.len

def glue : List Text → Text
  | [] => Text.empty
  | t :: ts => Text.cat t (glue ts)

/-- Every byte of today's article is accounted for: the runs, read from their sources and
laid end to end, are today's text. -/
def Article.accounted (a : Article) : Bool := sameText (some (glue (a.blame.map a.fetch))) (some (a.today.getD Text.empty))

end Zakon
