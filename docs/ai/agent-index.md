<!-- lufia-agent-index:start (generated; replace the whole block, do not edit) -->
## Lufia Design System: component index

Shared UI comes from `@lufia/design-system`. Use a component listed here before writing one, and never invent a component or a prop.

- Import `Name` from `@lufia/design-system/components/Name`; a line with `[subpath]` imports from `@lufia/design-system/subpath` instead.
- A line is `Name: props`. `*` is required, `+N` counts props not listed, `(a, b?)` are hook arguments, `<X>` is the export described when it is not `Name`, `also` names other exports of the same path.
- Status is beta unless the line says otherwise; alpha and beta may change in a minor release.
- Types, defaults, examples, keyboard and accessibility: `npx --no-install lufia-ai show Name`. To find a component for a task: `npx --no-install lufia-ai search "task"`.
- Every visible string is a prop (translate in the app). Style with `--lufia-*` semantic tokens only. Links render through `LufiaProvider`. Interactive components are client components.

### Actions

- ActionIcons (deprecated): <DeleteIcon> size title | also DuplicateIcon EditIcon OpenIcon +2
- Button: variant standalone size loading fullWidth iconStart +4
- Chip: iconStart size tone disabled onClick selected +3
- IconButton: aria-label* icon* href title variant standalone +7
- Link: href* externalLabel variant iconStart iconEnd
- MoreActions: label* items* align size variant icon +4
- PageActions: moreLabel* primary secondary overflow size collapse +2

### Forms

- Checkbox: label* hint error indeterminate size
- ChoiceTile: label* disabled eyebrow description selected emphasis +2
- Combobox: options* loadingLabel* emptyLabel* name value defaultValue +16
- DateField: type value defaultValue onValueChange min max +4
- DateRangeField: legend* startLabel* endLabel* type value defaultValue +12
- FileField: chooseLabel* formatRejection* replaceLabel dropLabel emptyLabel maxSize +10
- FormField: label* id labelHidden hint error required +3 | also FormFieldContext useFormFieldControl useFormFieldLabelId
- ListField: label* labels* name items defaultItems onChange +14
- OptionRow: title* disabled eyebrow description meta leading +8
- PendingSubmit: pendingLabel* progress pending variant size fullWidth +1
- RadioGroup: options* label aria-label aria-labelledby hint error +10
- SearchInput: onChange value defaultValue onValueChange onSearch debounceMs +6
- SegmentedToggle: label* options* value defaultValue onValueChange allowDeselect +5
- Select: size variant options groups placeholder allowEmpty +1
- SlotPicker: days* daysLabel* slotsLabel* emptyDayLabel* noDaysLabel* value +12
- Switch: label* name defaultChecked hint error checked +2 | also SwitchInput
- TextInput: size prefix suffix invalid
- Textarea: invalid showCount formatCount formatCountAnnouncement autoSize maxRows +1

### Overlays

- CommandPalette: open* onOpenChange* items* labels* hint hintPlacement +11
- ConfirmDialog: open* title* message* confirmLabel* cancelLabel* onConfirm* +8 | also useConfirmDialog
- Menu: label* items* role presentation trigger initialFocus +7
- Modal: open* onClose* title* description size sheetPlacement +20
- NotificationCenter: label* unreadCount* unreadLabel* unreadCountLabel* items* tabs +21 | also NotificationPanel NotificationSummary
- Popover: trigger* label* open defaultOpen onOpenChange placement +2
- Tooltip: content* placement relation delay disabled
- Tour: steps* open* labels* stepIndex defaultStepIndex onStepChange +12
- TourProvider: tours* location* navigate* storageKey* labels* missingBody* +9 | also TourStartButton useTourOffer useTours

### Navigation

- AppShell: groups* labels* currentPath isActive brand context +35 | also MobileFloatBar MobileFloatBarButton MobileFloatBarSeparator +13
- FilterLinks: label* items* value layout
- NavRow: title* description meta badge icon href +2
- PageHeader: title* eyebrow leading headingLevel description actions +2
- Pagination: page* onPageChange* labels* totalPages hasNext total +7
- PeerNav: label* items* value defaultValue onValueChange layout +5
- SectionHeader: title* headingLevel description actions titleId
- SectionIndex: label* items* title
- SetupGuideDock: label* done* total* panelLabel* closeLabel* valueText +5
- SetupGuideLauncher: label* done* total* href valueText onClick +2
- Stepper: steps* current* onStepClick
- Tabs: items* label labelledBy value defaultValue onValueChange +3

### Data display

- ActivityList: items* timeline
- AttentionList: items groups barStyle
- Avatar: name* src size shape tint tintKey +3 | also AvatarGroup
- Badge: tone dot truncate wrap | also StatusBadge
- BarList: title* rows* summary total reference titleVisibility +1
- Board (alpha): label* columns* headingLevel moveTargets moveToLabel onMove +3
- BulletBar: value* target* label* headroom tone
- Card: as title headingLevel titleId titleRef titleFocusable +8 | also CardInset
- Checklist: items* title statusLabels density
- CitationList: items* title
- ColumnChart: title* series* columns* titleVisibility summary formatValue +5
- DetailAttentionCard: tone* title* description meta action toneLabel
- DetailList: rows*
- DetailSectionCard: title* description icon action
- Disclosure: summary* name defaultOpen variant size description +4
- OneWayDisclosure: trigger* open defaultOpen onOpenChange variant label +1
- ProgressBar: label* value indeterminate max valueText tone +2
- ProgressRing: value* label* max valueText tone size +1
- QueueSummary: items* clearLabel* allClearTitle* allClearBody unknownValue
- SetupGuide: title* steps* progressLabel* formatProgress* statusLabels* description +14
- SortableTh: dir* label* active* onSort* abbr wrap +1
- Sparkline: values* label* variant tone
- StackedBar: segments* label* formatValue formatPercent legend showPercent
- StatStrip: aria-label
- StatTile: label* value* tone toneSurface layout labelLines +12
- StatusTimeline: tracks*
- Table: caption showCaption captionTone aria-label aria-labelledby responsive +7 | also TableBody TableEmpty TableFoot +4
- TableToolbar: filters activeFilter onFilterChange filtersLabel search onSearchChange +3
- Thumbnail: src alt icon size fit tint +3

### Feedback

- Banner: variant title icon action open onDismiss +6
- EmptyState: title* icon body action
- SkeletonCard: as titleId titleRef titleFocusable leading padding +4
- SkeletonPageHeader: eyebrow description actions still
- SkeletonRegion: label*
- SkeletonTable: rows columns stackBelow still
- Spinner: size label
- StatusIcon: tone* variant size label drawOn
- SuccessCheck: title size
- Toast: <ToastProvider> placement limit duration container toneAliases viewportClassName | also useOptionalToast useToast

### Motion

- AnimatedNumber [motion]: value* format duration
- ChangeHighlight [motion]: value*
- Collapse [motion]: open*
- ListTransition [motion]: items* getKey* as itemClassName
- Reveal [motion]: show* as variant appear onExited
- RouteTransition [motion]: transitionKey* variant
- Skeleton [motion]: variant width height still label
- Stagger [motion]: as limit

### Utilities

- ChartKit: types only
- Icon: size title | also ArrowDownIcon ArrowLeftIcon ArrowRightIcon +48
- LufiaProvider: linkComponent labels | also LufiaLink useLufia
- MenuToggleIcon: open* size
- VisuallyHidden

### Hooks

- useBodyScrollLock: (locked, options?)
- useDismiss: (open, close, root, toggle?, portalled?)
- useFocusTrap: (open, ref, options?)
- useMediaQuery: (query, options?)
- useModalState: (options?)
- usePagination: (items, pageSize?, resetKey?)
- usePrefersReducedMotion [motion]: ()
- useSlidingIndicator: (container, activeSelector, key, options?)
- useStepDirection: (step, active?)

<!-- lufia-agent-index:end -->
