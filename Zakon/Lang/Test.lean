import Zakon.Lang.Bill
/-!
# Tests for a constitution

    /-- The President is elected for six years. -/
    test six_years : a81.speaks now txt!"сроком на шесть лет"

A test is a yes-or-no question about the text that must be answered yes today; declaring
it proves it. `#test FourYears` asks every test again inside an amendment, where the
articles it changes mean the amended articles. A test that falls is not an error in the
amendment. It is what the amendment changes, found without anyone looking for it. The
answers come from the kernel.
-/
open Lean Elab Command Meta Term

namespace Zakon

structure TestRecord where
  name : Name
  doc : String
  stx : Syntax
  ns : Name
  deriving Inhabited

initialize testExt : SimplePersistentEnvExtension TestRecord (Array TestRecord) ←
  registerSimplePersistentEnvExtension { addEntryFn := Array.push, addImportedFn := fun xs => xs.foldl (· ++ ·) #[] }

syntax docComment "test " ident " : " term : command

def askKernel (e : Expr) : MetaM Bool := do
  let r ← ofExceptKernelException (Kernel.whnf (← getEnv) {} e)
  if r.isConstOf ``Bool.true then return true
  if r.isConstOf ``Bool.false then return false
  throwError "the kernel could not answer: {r}"

elab_rules : command
  | `($doc:docComment test $n : $t) => do
    elabCommand (← `($doc:docComment theorem $n : ($t : Bool) = true := by decide +kernel))
    let d ← getDocStringText doc
    modifyEnv (testExt.addEntry · { name := (← getCurrNamespace) ++ n.getId, doc := strip d, stx := t, ns := ← getCurrNamespace })

def findBill (b : Ident) : CommandElabM BillRecord := do
  let some r := (billExt.getState (← getEnv)).find? (fun r => r.name == b.getId || b.getId.isSuffixOf r.name)
    | throwErrorAt b "no amendment called {b.getId}"
  return r

def runTests (b : Name) : CommandElabM (Nat × Array TestRecord) := do
  let ts := testExt.getState (← getEnv)
  let mut fell := #[]
  for t in ts do
    let ok ← liftTermElabM <| withTheReader Core.Context
        (fun c => { c with currNamespace := b, openDecls := .simple t.ns [] :: c.openDecls }) do
      let e ← elabTermEnsuringType t.stx (mkConst ``Bool)
      synthesizeSyntheticMVarsNoPostponing
      askKernel (← instantiateMVars e)
    unless ok do fell := fell.push t
  return (ts.size, fell)

elab "#test " b:ident : command => do
  let r ← findBill b
  let (n, fell) ← runTests r.name
  let lines := fell.map (fun t => m!"  ✗ {t.name.componentsRev.head!}: {t.doc}")
  logInfo (m!"{r.title}\n{n} tests, {n - fell.size} still hold, {fell.size} would not:" ++
    (if fell.isEmpty then m!" none" else m!"\n" ++ MessageData.joinSep lines.toList m!"\n"))

end Zakon
