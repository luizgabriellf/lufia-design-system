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
- Button: variant standalone size loading fullWidth iconStart iconEnd +3
- Chip: iconStart size tone disabled onClick selected onRemove +2
- IconButton: aria-label* icon* href title variant standalone loading +6
- Link: href* externalLabel variant iconStart iconEnd
- MoreActions: label* items* align size variant icon showLabel +3
- PageActions: moreLabel* primary secondary overflow size collapse hideBelow +1

### Forms

- Checkbox: label* hint error indeterminate size
- ChoiceTile: label* disabled eyebrow description selected emphasis size +1
- Combobox: options* loadingLabel* emptyLabel* name value defaultValue onValueChange +15
- DateField: type value defaultValue onValueChange min max step +3
- DateRangeField: legend* startLabel* endLabel* type value defaultValue onValueChange +11
- FileField: chooseLabel* formatRejection* replaceLabel dropLabel emptyLabel maxSize maxFiles +9
- FormField: label* id labelHidden hint error required nativeRequired +2 | also FormFieldContext useFormFieldControl useFormFieldLabelId
- ListField: label* labels* name items defaultItems onChange serialize +13
- OptionRow: title* disabled eyebrow description meta leading trailing +7
- PendingSubmit: pendingLabel* progress pending variant size fullWidth iconStart
- RadioGroup: options* label aria-label aria-labelledby hint error required +9
- SearchInput: onChange value defaultValue onValueChange onSearch debounceMs clearLabel +5
- SegmentedToggle: label* options* value defaultValue onValueChange allowDeselect onDeselect +4
- Select: size variant options groups placeholder allowEmpty invalid
- SlotPicker: days* daysLabel* slotsLabel* emptyDayLabel* noDaysLabel* value defaultValue +11
- Switch: label* name defaultChecked hint error checked onCheckedChange +1 | also SwitchInput
- TextInput: size prefix suffix invalid
- Textarea: invalid showCount formatCount formatCountAnnouncement autoSize maxRows rootClassName

### Overlays

- CommandPalette: open* onOpenChange* items* labels* hint hintPlacement notice +10
- ConfirmDialog: open* title* message* confirmLabel* cancelLabel* onConfirm* onCancel* +7 | also useConfirmDialog
- Menu: label* items* role presentation trigger initialFocus closeOnSelect +6
- Modal: open* onClose* title* description size sheetPlacement sheetHeight +19
- NotificationCenter: label* unreadCount* unreadLabel* unreadCountLabel* items* tabs activeTab +20 | also NotificationPanel NotificationSummary
- Popover: trigger* label* open defaultOpen onOpenChange placement align +1
- Tooltip: content* placement relation delay disabled
- Tour: steps* open* labels* stepIndex defaultStepIndex onStepChange onClose +11
- TourProvider: tours* location* navigate* storageKey* labels* missingBody* normalizePath +8 | also TourStartButton useTourOffer useTours

### Navigation

- AppShell: groups* labels* currentPath isActive brand context footer +34 | also MobileFloatBar MobileFloatBarButton MobileFloatBarSeparator +13
- FilterLinks: label* items* value layout
- NavRow: title* description meta badge icon href onClick +1
- PageHeader: title* eyebrow headingLevel description actions
- Pagination: page* onPageChange* labels* totalPages hasNext total hrefFor +6
- PeerNav: label* items* value defaultValue onValueChange layout onItemClick +4
- SectionHeader: title* headingLevel description actions titleId
- SectionIndex: label* items* title
- SetupGuideDock: label* done* total* panelLabel* closeLabel* valueText attention +4
- SetupGuideLauncher: label* done* total* href valueText onClick attention +1
- Stepper: steps* current* onStepClick
- Tabs: items* label labelledBy value defaultValue onValueChange orientation +2

### Data display

- ActivityList: items* timeline
- AttentionList: items groups barStyle
- Badge: tone dot truncate wrap | also StatusBadge
- BarList: title* rows* summary total reference titleVisibility valueWrap
- Board (alpha): label* columns* headingLevel moveTargets moveToLabel onMove moveMenuLabel +2
- BulletBar: value* target* label* headroom tone
- Card: as title headingLevel titleId titleRef titleFocusable description +6 | also CardInset
- Checklist: items* title statusLabels density
- CitationList: items* title
- ColumnChart: title* series* columns* titleVisibility summary formatValue legend +4
- DetailAttentionCard: tone* title* description meta action toneLabel
- DetailList: rows*
- DetailSectionCard: title* description icon action
- Disclosure: summary* name defaultOpen variant size description meta +3
- OneWayDisclosure: trigger* open defaultOpen onOpenChange variant label panelClassName
- ProgressBar: label* value indeterminate max valueText tone size +1
- ProgressRing: value* label* max valueText tone size animateChanges
- QueueSummary: items* clearLabel* allClearTitle* allClearBody unknownValue
- SetupGuide: title* steps* progressLabel* formatProgress* statusLabels* description headingLevel +13
- SortableTh: dir* label* active* onSort* abbr wrap minWidth
- Sparkline: values* label* variant tone
- StackedBar: segments* label* formatValue formatPercent legend showPercent
- StatStrip: aria-label
- StatTile: label* value* tone toneSurface layout labelLines quiet +11
- StatusTimeline: tracks*
- Table: caption showCaption captionTone aria-label aria-labelledby responsive cardsBelow +6 | also TableBody TableEmpty TableFoot +4
- TableToolbar: filters activeFilter onFilterChange filtersLabel search onSearchChange searchPlaceholder +2

### Feedback

- Banner: variant title icon action open onDismiss dismissLabel +5
- EmptyState: title* icon body action
- SkeletonCard: as titleId titleRef titleFocusable padding header lines +2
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
