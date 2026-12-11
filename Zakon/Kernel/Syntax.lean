import Lean
import Zakon.Kernel.Text
/-!
`txt!"..."` writes a `Text` as its words. The source stays readable and the
environment holds the number.
-/
open Lean Elab Term Meta

namespace Zakon

partial def encodeBytes (b : ByteArray) (lo hi : Nat) : Nat :=
  if hi ≤ lo then 0
  else if hi = lo + 1 then (b.get! lo).toNat
  else
    let mid := (lo + hi) / 2
    encodeBytes b lo mid + (encodeBytes b mid hi) <<< (8 * (mid - lo))

partial def decodeBytes (n c : Nat) (out : ByteArray) : ByteArray :=
  if n = 0 then out
  else if n = 1 then out.push (UInt8.ofNat c)
  else
    let h := n / 2
    decodeBytes (n - h) (c >>> (8 * h)) (decodeBytes h (c % (1 <<< (8 * h))) out)

def Text.words (t : Text) : String := (String.fromUTF8? (decodeBytes t.len t.code .empty)).getD "(not utf-8)"

instance : ToString Text := ⟨Text.words⟩

instance (priority := high) : Repr Text := ⟨fun t _ => repr t.words⟩

def mkText (s : String) : Text := let b := s.toUTF8; ⟨b.size, encodeBytes b 0 b.size⟩

def textExpr (t : Text) : Expr := mkApp2 (mkConst ``Text.mk) (mkNatLit t.len) (mkNatLit t.code)

elab:max "txt!" s:str : term => return textExpr (mkText s.getString)

end Zakon
