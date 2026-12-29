# Ordered motion graph

Array order defines the motion pipeline. Groups form a parallel tree of controls and do not alter execution order. Group strength multiplies descendants, rate multiplies angular or spatial frequency, and bypass disables descendants. Inner-to-outer rate products clamp to ±64. Removing a group in Studio releases its direct children to root. Earlier and Later change evaluation order. Graph undo retains up to 50 changes. Arbitrary socket connections remain planned.
