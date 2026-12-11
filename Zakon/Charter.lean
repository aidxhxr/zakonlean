import Zakon.Lang.Test
import Zakon.Const
/-!
# A test suite for the Constitution

Each test is something the Constitution says today, written as a question about its words
and answered by the kernel. `#test` asks every one again of an amendment, so the suite says
what an amendment changes beyond the lines it edits. A falling test is not a fault: some
are guarantees, where falling ought to be noticed; others are plain facts, such as a number
of seats, where falling is the point.
-/
namespace Zakon

/-! ## Foundations and rights (chapters 1 and 2, which only a Constitutional Assembly can revise) -/

/-- Russia is a democratic federal state under the rule of law, with a republican form of government. -/
test democratic_federal : a1.speaks now txt!"демократическое федеративное правовое государство с республиканской формой правления"

/-- The person, and the person's rights and freedoms, are the highest value. -/
test rights_highest_value : a2.speaks now txt!"Человек, его права и свободы являются высшей ценностью."

/-- No ideology may be made the state's or compulsory. -/
test no_state_ideology : a13.speaks now txt!"Никакая идеология не может устанавливаться в качестве государственной или обязательной."

/-- Russia is a secular state. -/
test secular : a14.speaks now txt!"Российская Федерация — светское государство."

/-- Where a treaty and a federal law differ, the treaty applies. -/
test treaties_over_laws : a15.speaks now txt!"то применяются правила международного договора"

/-- No other provision may contradict the foundations of the constitutional order. -/
test foundations_first : a16.speaks now txt!"Никакие другие положения настоящей Конституции не могут противоречить основам конституционного строя Российской Федерации."

/-- Everyone has the right to life. -/
test right_to_life : a20.speaks now txt!"Каждый имеет право на жизнь."

/-- No detention beyond 48 hours without a court's decision. -/
test forty_eight_hours : a22.speaks now txt!"До судебного решения лицо не может быть подвергнуто задержанию на срок более 48 часов."

/-- Censorship is forbidden. -/
test no_censorship : a29.speaks now txt!"Цензура запрещается."

/-- Citizens may assemble peacefully, without weapons. -/
test assembly : a31.speaks now txt!"имеют право собираться мирно, без оружия"

/-- A citizen cannot be expelled or handed to another state. -/
test no_extradition : a61.speaks now txt!"не может быть выслан за пределы Российской Федерации или выдан другому государству"

/-! ## The Federation, the President and Parliament (chapters 3 to 8) -/

/-- Russian is the state language, as the language of the state-forming people (2020). -/
test state_forming_people : a68.speaks now txt!"русский язык как язык государствообразующего народа"

/-- Marriage is protected as a union of a man and a woman (2020). -/
test marriage : a72.speaks now txt!"защита института брака как союза мужчины и женщины"

/-- Decisions of interstate bodies read against the Constitution are not to be carried out (2020). -/
test interstate_decisions : a79.speaks now txt!"не подлежат исполнению в Российской Федерации"

/-- Acts aimed at giving away territory, and calls for them, are not allowed (2020). -/
test no_alienation : a67.speaks now txt!"направленные на отчуждение части территории Российской Федерации, а также призывы к таким действиям не допускаются"

/-- The President is elected for six years. -/
test president_six_years : a81.speaks now txt!"избирается сроком на шесть лет"

/-- Not more than two terms. -/
test two_terms : a81.speaks now txt!"не может занимать должность Президента Российской Федерации более двух сроков."

/-- The terms held before 2020 are not counted. -/
test terms_reset : a81.speaks now txt!"без учета числа сроков"

/-- A candidate must have lived in Russia for at least 25 years. -/
test residence_25 : a81.speaks now txt!"не менее 25 лет"

/-- A former President is a senator for life. -/
test senator_for_life : a95.speaks now txt!"— пожизненно"

/-- The State Duma has 450 deputies. -/
test duma_450 : a95.speaks now txt!"Государственная Дума состоит из 450 депутатов."

/-- The State Duma is elected for five years. -/
test duma_five_years : a96.speaks now txt!"избирается сроком на пять лет"

/-- After three rejections of a Prime Minister, the President appoints. -/
test three_rejections : a111.speaks now txt!"После трехкратного отклонения"

/-- The Constitutional Court has 11 judges. -/
test court_11 : a125.speaks now txt!"состоит из 11 судей"

/-! ## Amendment (chapter 9) -/

/-- Chapters 1, 2 and 9 cannot be revised by the Federal Assembly. -/
test entrenched : a135.speaks now txt!"Положения глав 1, 2 и 9 Конституции Российской Федерации не могут быть пересмотрены Федеральным Собранием."

/-- Amendments to chapters 3 to 8 need two thirds of the subjects' legislatures. -/
test two_thirds_of_subjects : a136.speaks now txt!"не менее чем двух третей субъектов Российской Федерации"

end Zakon
