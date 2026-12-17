/**
 * The building blocks of every part of the customization API
 * (`docs/architecture/customize-pages.md`).
 *
 * - `Part` renders one element with the anatomy attributes a style rule reads
 *   (`data-scope`, `data-part`, `data-state`), and `asChild` renders the
 *   caller's element instead. The anatomy attributes are API
 *   (`skills/webhelp-lite-chrome/references/api.md` section 9); the element is not.
 * - A **class recipe** holds one literal Tailwind class string per part key. A
 *   namespace `Root` publishes the recipe in effect. `className` on one part
 *   merges over its recipe class, `classNames` on the `Root` names the parts
 *   below it, `recipe` replaces the map, and `unstyled` drops it. A recipe holds
 *   literal strings only, because Tailwind finds a class by scanning source text.
 * - The **namespace state** is what a `Root` builds and every part below reads.
 *   Three names reach it: the namespace hook, `Context` with a function child,
 *   and `RootProvider`, which takes a value the template owns. A part used
 *   outside its `Root` is a programming error, so the hook throws.
 *
 * {@link createNamespace} builds the styling and the state of one namespace.
 */

import {
  Children, cloneElement, createContext, createElement, forwardRef, isValidElement, useContext, useMemo,
} from 'react';
import { twMerge } from 'tailwind-merge';

/** @typedef {import('react').ReactNode} ReactNode */

/**
 * Merge class strings with `tailwind-merge`: a later string wins its own
 * Tailwind group and leaves the other groups alone. The caller's string comes
 * last, so the caller's class wins a conflict (`api.md` section 5).
 *
 * @param {...(string|null|undefined|false)} classNames Class strings in
 *   increasing priority: the recipe first, the caller's own class last.
 * @returns {string} The merged class string, empty when nothing was passed.
 */
export function mergeClasses(...classNames) {
  return twMerge(classNames.filter((value) => typeof value === 'string' && value !== ''));
}

/**
 * Value of one extra anatomy attribute. `undefined` writes no attribute.
 *
 * @typedef {string|number|boolean|undefined} PartAttributeValue
 */

/**
 * The properties every part accepts. A part forwards each property it does not
 * read to its element, which differs per part, so the type is React's whole
 * attribute list plus the `data-` attributes a template writes.
 *
 * @typedef {import('react').AllHTMLAttributes<HTMLElement>
 *   & { [dataAttribute: `data-${string}`]: PartAttributeValue }
 *   & {
 *     scope: string,
 *     part: string,
 *     element?: string|import('react').ElementType,
 *     state?: string|null,
 *     attributes?: Record<string, PartAttributeValue>|null,
 *     asChild?: boolean,
 *   }} PartProps
 */

/**
 * Render one part element with its anatomy attributes. `state` writes
 * `data-state`, `attributes` writes extra documented attributes such as
 * `data-depth`, and `asChild` clones the single child with these props.
 *
 * @type {import('react').ForwardRefExoticComponent<PartProps & import('react').RefAttributes<HTMLElement>>}
 */
export const Part = forwardRef(function Part({
  scope, part, element = 'div', state = null, attributes = null, asChild = false, className = '', children = null, ...rest
}, ref) {
  const props = {
    'data-scope': scope,
    'data-part': part,
    ...(state === null || state === undefined ? null : { 'data-state': state }),
    ...(attributes && Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== undefined))),
    ...rest,
    className: className === '' ? undefined : className,
    ...(ref ? { ref } : null),
  };
  if (!asChild) return createElement(element, props, children);
  const child = /** @type {import('react').ReactElement<PartProps>} */ (Children.only(children));
  if (!isValidElement(child)) return null;
  // The child element belongs to the caller, so its own class wins the merge.
  return cloneElement(child, { ...props, className: mergeClasses(className, child.props.className) || undefined });
});

/**
 * A class recipe: one literal Tailwind class string per part key, in camel case.
 *
 * @typedef {Record<string, string>} ClassRecipe
 */

/**
 * The styling one namespace `Root` publishes to the parts below it.
 *
 * @typedef {object} PartStylingValue
 * @property {ClassRecipe|null} recipe Replacement class map, or null.
 * @property {ClassRecipe|null} classNames Classes per part key, or null.
 * @property {boolean} unstyled Render the anatomy with no classes.
 */

/**
 * The three styling props every namespace `Root` accepts.
 *
 * @typedef {object} StylingProps
 * @property {ClassRecipe} [recipe] Replacement class map.
 * @property {ClassRecipe} [classNames] Classes per part key.
 * @property {boolean} [unstyled] Render the anatomy with no classes.
 */

/**
 * The props of a namespace `Root`: the styling props, and what it forwards to
 * its own part element.
 *
 * @typedef {StylingProps & Partial<PartProps>} RootProps
 */

/** Shared empty map, so a `Root` with no `classNames` keeps a stable value. */
const NO_CLASS_NAMES = Object.freeze({});

/**
 * Split the three styling props off the props a `Root` forwards to its element.
 *
 * @param {RootProps} props Props of a `Root`.
 * @returns {{styling: PartStylingValue, rest: Partial<PartProps>}} The styling, and every other prop.
 */
export function splitStylingProps({ recipe = null, classNames = null, unstyled = false, ...rest }) {
  return { styling: { recipe, classNames, unstyled }, rest };
}

/**
 * Build the styling context of one part namespace.
 *
 * `resolvePartClass` resolves against a styling value the caller holds: a
 * `Root` renders the provider, so it is above its own context and cannot use
 * `usePartClass`.
 *
 * @param {string} scope Namespace name, written as `data-scope` by its parts.
 * @param {ClassRecipe} defaultRecipe Class recipe of the namespace.
 * @returns {{
 *   scope: string,
 *   defaultRecipe: ClassRecipe,
 *   StylingProvider: import('react').FunctionComponent<StylingProps & {children?: ReactNode}>,
 *   usePartClass: (partKey: string, className?: string) => string,
 *   resolvePartClass: (styling: PartStylingValue|null, partKey: string, className?: string) => string,
 * }} The namespace styling.
 */
export function createPartStyling(scope, defaultRecipe) {
  const frozenRecipe = Object.freeze({ ...defaultRecipe });
  /** @type {import('react').Context<PartStylingValue|null>} */
  const StylingContext = createContext(null);

  const resolvePartClass = (styling, partKey, className = '') => {
    if (styling?.unstyled) return mergeClasses(className);
    const recipeClass = (styling?.recipe ?? frozenRecipe)[partKey] ?? '';
    return mergeClasses(recipeClass, styling?.classNames?.[partKey] ?? '', className);
  };

  /**
   * Publish the recipe, the named classes, and the unstyled flag of one `Root`.
   *
   * @param {StylingProps & {children?: ReactNode}} props Styling props and the parts.
   * @returns {import('react').ReactElement} The provider.
   */
  function StylingProvider({ recipe = null, classNames = null, unstyled = false, children }) {
    const value = useMemo(() => ({
      recipe: recipe || frozenRecipe, classNames: classNames || NO_CLASS_NAMES, unstyled: Boolean(unstyled),
    }), [recipe, classNames, unstyled]);
    return <StylingContext.Provider value={value}>{children}</StylingContext.Provider>;
  }

  /**
   * Resolve the class of one part inside the namespace.
   *
   * @param {string} partKey Recipe key of the part.
   * @param {string} [className] The caller's own class string.
   * @returns {string} Recipe class, named class, and caller class, merged.
   */
  function usePartClass(partKey, className = '') {
    return resolvePartClass(useContext(StylingContext), partKey, className);
  }

  return { scope, defaultRecipe: frozenRecipe, StylingProvider, usePartClass, resolvePartClass };
}

/**
 * The state contract of one namespace.
 *
 * @template TState
 * @typedef {object} PartStateContract
 * @property {import('react').Context<TState|undefined>} StateContext The context a `Root` publishes on.
 * @property {() => TState} useNamespaceState The state of the enclosing `Root`; throws outside one.
 * @property {() => TState|undefined} useOptionalNamespaceState The state, or `undefined` outside a `Root`.
 * @property {import('react').FunctionComponent<{children: (state: TState) => ReactNode}>} Context
 *   Hands the state to a function child.
 */

/**
 * Build the state contract of one namespace.
 *
 * @template TState
 * @param {string} namespace Namespace name, used in the failure message.
 * @returns {PartStateContract<TState>} The state contract.
 */
export function createPartState(namespace) {
  /** @type {import('react').Context<TState|undefined>} */
  const StateContext = createContext(undefined);
  const useOptionalNamespaceState = () => useContext(StateContext);
  const useNamespaceState = () => {
    const state = useContext(StateContext);
    if (state === undefined) throw new Error(`${namespace} part used outside ${namespace}.Root or ${namespace}.RootProvider`);
    return state;
  };
  const Context = ({ children }) => children(useNamespaceState());
  return { StateContext, useNamespaceState, useOptionalNamespaceState, Context };
}

/**
 * The styling and the state of one namespace, and the three renderers every
 * namespace shares.
 *
 * @template TState
 * @typedef {ReturnType<typeof createPartStyling> & PartStateContract<TState> & {
 *   RootProvider: import('react').FunctionComponent<StylingProps & {value: TState, children?: ReactNode}>,
 *   renderRoot: (props: RootProps & {value?: TState}, partProps?: Partial<PartProps>) => import('react').ReactElement,
 *   leaf: (part: string, element: string, fixed?: Partial<PartProps>) => import('react').FunctionComponent<Partial<PartProps>>,
 * }} PartNamespace
 */

/**
 * Build one part namespace.
 *
 * - `RootProvider` drives the parts from a value the template owns.
 * - `renderRoot` renders a `Root`: the styling and the state providers around
 *   the `root` part element.
 * - `leaf` builds a part that draws one element with its recipe class. The
 *   recipe key is the camel-case form of the part name; `fixed.children` is the
 *   default content.
 *
 * @template TState
 * @param {string} name Namespace name, for example `Toc`. Its lower-case form
 *   is the `data-scope` of the parts.
 * @param {ClassRecipe} recipe Class recipe of the namespace.
 * @returns {PartNamespace<TState>} The namespace.
 */
export function createNamespace(name, recipe) {
  const scope = name.toLowerCase();
  const styling = createPartStyling(scope, recipe);
  /** @type {PartStateContract<TState>} */
  const state = createPartState(name);
  const { StylingProvider, resolvePartClass, usePartClass } = styling;
  const { StateContext } = state;

  const RootProvider = ({ value, children, ...props }) => (
    <StylingProvider {...splitStylingProps(props).styling}>
      <StateContext.Provider value={value}>{children}</StateContext.Provider>
    </StylingProvider>
  );

  const renderRoot = ({ value, className = '', children, ...props }, partProps = {}) => {
    const { styling: stylingValue, rest } = splitStylingProps(props);
    return (
      <StylingProvider {...stylingValue}>
        <StateContext.Provider value={value}>
          <Part scope={scope} part="root" {...partProps} className={resolvePartClass(stylingValue, 'root', className)} {...rest}>
            {children}
          </Part>
        </StateContext.Provider>
      </StylingProvider>
    );
  };

  const leaf = (part, element, { children: defaultChildren = null, ...fixed } = {}) => {
    const key = part.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
    return function NamespacePart({ className = '', children = defaultChildren, ...rest }) {
      return (
        <Part scope={scope} part={part} element={element} {...fixed} className={usePartClass(key, className)} {...rest}>
          {children}
        </Part>
      );
    };
  };

  return { ...styling, ...state, RootProvider, renderRoot, leaf };
}

/**
 * Read the value of a context that one item part publishes, or throw outside it.
 *
 * @template TValue
 * @param {import('react').Context<TValue|undefined>} context The item context.
 * @param {string} message The failure message.
 * @returns {TValue} The value.
 */
export function useItemContext(context, message) {
  const value = useContext(context);
  if (value === undefined) throw new Error(message);
  return value;
}

/**
 * The named state contracts of the parts. A `RootProvider` takes a value the
 * template owns, and a part renders every load status, so every member is
 * optional. Each state is the value of the matching hook (`../hooks.jsx`).
 *
 * @typedef {'idle'|'loading'|'ready'|'error'|'not-found'} PartStatus
 * @typedef {import('../hooks.jsx').TocEntry} TocEntry
 * @typedef {import('../hooks.jsx').ReadingNeighbour} ReadingNeighbour
 * @typedef {import('../hooks.jsx').OutlineHeading} OutlineHeading
 * @typedef {{topicPath?: string, href?: string}} TocNavigationTarget
 * @typedef {Partial<import('../hooks.jsx').TocHookValue>} TocState
 * @typedef {Partial<import('../hooks.jsx').OutlineHookValue>} OutlineState
 * @typedef {Partial<import('../hooks.jsx').ReadingOrderHookValue>} ReadingOrderState
 * @typedef {{label: string, href?: string|null}} BreadcrumbCrumbSource
 * @typedef {{trail?: BreadcrumbCrumbSource[]}} BreadcrumbState
 * @typedef {Partial<Omit<import('../hooks.jsx').TopicHookValue, 'title'>> & {title?: ReactNode}} TopicState
 * @typedef {OutlineHeading & {active: boolean, nested: boolean}} OutlineItemEntry
 */
