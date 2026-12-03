// Review R03: the rules of the stepper (navigation, state per step, validation) and the data the
// step indicator builds its markup from. The toolkit parts are replaced by small fakes.
'use strict';

module.exports = function (t) {
    t.load('src/stepper/StepperMixin.js');
    t.load('src/stepper/StepIndicatorBase.js');

    var mixin = t.cls('NC.stepper.StepperMixin'),
        indicatorBase = t.cls('NC.stepper.StepIndicatorBase'),
        nextId = 0;

    function makeItem(step, valid) {
        var id = 'item-' + (++nextId);

        return { step: step || {}, valid: valid !== false, getId: function () { return id; } };
    }

    // A stepper made of the mixin, with `count` steps and the getters and setters Ext makes.
    function makeStepper(count, cfg) {
        var s = Object.assign({}, mixin),
            i;

        s.items = [];
        s.events = [];
        s.shown = [];
        s.cancel = false;
        s.cfg = Object.assign({ activeStep: 0, linear: true, validateOnNext: true, allowStepSelect: true },
            cfg);

        for (i = 0; i < count; i++) {
            s.items.push(makeItem({ title: 'T' + i }));
        }

        ['linear', 'validateOnNext', 'allowStepSelect', 'showNavigation', 'accessibleLabel'].forEach(function (name) {
            s['get' + name.charAt(0).toUpperCase() + name.slice(1)] = function () { return s.cfg[name]; };
        });
        s.getActiveStep = function () { return s.cfg.activeStep; };
        s.setActiveStep = function (value) {
            var old = s.cfg.activeStep;

            value = s.applyActiveStep(value, old);

            if (value !== undefined) {
                s.cfg.activeStep = value;

                if (value !== old) {
                    s.updateActiveStep(value, old);
                }
            }
        };
        s.getStepItems = function () { return s.items; };
        s.activateStepItem = function (item) { s.shown.push(item); };
        s.validateStepItem = function (item) { return item.valid; };
        s.publishState = function () {};
        s.on = function () {};
        s.fireEvent = function (name) {
            s.events.push(name);

            return name === 'beforestepchange' && s.cancel ? false : undefined;
        };

        s.initStepper();

        return s;
    }

    t.test('linear: a step cannot be reached before the ones in front of it are complete', function () {
        var s = makeStepper(3);

        t.equal(s.canGoTo(0), true);
        t.equal(s.canGoTo(1), false);
        t.equal(s.canGoTo(2), false);
        t.equal(s.canGoTo(3), false, 'past the end');
        t.equal(s.canGoTo(-1), false);

        s.setStepComplete(0, true);
        t.equal(s.canGoTo(1), true);
        t.equal(s.canGoTo(2), false);
    });

    t.test('an optional step does not block a linear stepper', function () {
        var s = makeStepper(3);

        s.items[1].step.optional = true;
        s.setStepComplete(0, true);

        t.equal(s.canGoTo(2), true);
    });

    t.test('not linear: any step can be reached', function () {
        var s = makeStepper(3, { linear: false });

        t.equal(s.canGoTo(2), true);
    });

    t.test('nextStep validates, completes the step and moves on; the last one finishes', function () {
        var s = makeStepper(2);

        s.items[0].valid = false;
        t.equal(s.nextStep(), false);
        t.equal(s.getStepError(0), s.invalidMessage);
        t.equal(s.getActiveStep(), 0);

        s.items[0].valid = true;
        t.equal(s.nextStep(), true);
        t.equal(s.isStepComplete(0), true);
        t.equal(s.getStepError(0), null, 'the error is gone');
        t.equal(s.getActiveStep(), 1);

        s.events.length = 0;
        t.equal(s.nextStep(), true);
        t.equal(s.events.indexOf('finish') !== -1, true);
        t.equal(s.getActiveStep(), 1);
    });

    t.test('an optional step is not validated', function () {
        var s = makeStepper(2);

        s.items[0].valid = false;
        s.items[0].step.optional = true;

        t.equal(s.nextStep(), true);
    });

    t.test('goTo ignores an index that is not a step', function () {
        var s = makeStepper(3, { linear: false });

        [-1, 3, 99, 1.5, NaN, 'x', null, undefined].forEach(function (index) {
            t.equal(s.goTo(index), false, String(index));
            t.equal(s.getActiveStep(), 0, 'stays after ' + String(index));
        });

        t.equal(s.goTo('2'), true, 'a number in a string is fine');
        t.equal(s.getActiveStep(), 2);
    });

    t.test('a beforestepchange listener can cancel a change', function () {
        var s = makeStepper(3, { linear: false });

        s.cancel = true;
        t.equal(s.goTo(1), false);
        t.equal(s.getActiveStep(), 0);

        s.cancel = false;
        t.equal(s.goTo(1), true);
    });

    t.test('previousStep goes back, and not before the first step', function () {
        var s = makeStepper(3, { linear: false, activeStep: 1 });

        t.equal(s.previousStep(), true);
        t.equal(s.previousStep(), false);
        t.equal(s.getActiveStep(), 0);
    });

    t.test('the state stays with the step when a step is added in front', function () {
        var s = makeStepper(2, { linear: false }),
            added = makeItem({ title: 'New' });

        s.goTo(1);
        s.setStepComplete(1, true);
        s.setStepError(0, 'bad');

        s.items.unshift(added);
        s.events.length = 0;
        s.onStepItemsChanged();

        t.equal(s.isStepComplete(2), true, 'the complete step moved with its item');
        t.equal(s.getStepError(1), 'bad');
        t.equal(s.isStepComplete(0), false, 'the new step starts clean');
        t.equal(s.getActiveStep(), 2, 'the active step follows its item');
        t.equal(s.events.indexOf('beforestepchange'), -1, 'the rules are not asked');
        t.equal(s.events.indexOf('stepchange') !== -1, true);
    });

    t.test('removing a step before the active one moves the active step back', function () {
        var s = makeStepper(3, { linear: false, activeStep: 2 });

        s.setStepComplete(2, true);
        s.items.shift();
        s.onStepItemsChanged();

        t.equal(s.getActiveStep(), 1);
        t.equal(s.isStepComplete(1), true);
    });

    t.test('removing the active last step goes to the new last one', function () {
        var s = makeStepper(3, { linear: false, activeStep: 2 });

        s.items.pop();
        s.onStepItemsChanged();

        t.equal(s.getActiveStep(), 1);
    });

    t.test('reset clears the state and returns to the first step', function () {
        var s = makeStepper(3, { linear: false });

        s.goTo(2);
        s.setStepComplete(0, true);
        s.setStepError(1, 'bad');
        s.reset();

        t.equal(s.getActiveStep(), 0);
        t.equal(s.isStepComplete(0), false);
        t.equal(s.getStepError(1), null);
    });

    // The indicator: what the markup shows for each step.
    function makeIndicator(steps, active, selectable) {
        var i = Object.assign({}, indicatorBase),
            cfg = {
                steps: steps,
                activeStep: active,
                selectable: selectable !== false,
                stateLabels: { upcoming: 'not started', active: 'current step', complete: 'complete',
                    error: 'has errors', optional: 'Optional' }
            };

        i.getId = function () { return 'ind'; };
        i.getSteps = function () { return cfg.steps; };
        i.getActiveStep = function () { return cfg.activeStep; };
        i.getStateLabels = function () { return cfg.stateLabels; };
        i.getSelectable = function () { return cfg.selectable; };

        return i;
    }

    t.test('indicator: state of each step and its accessible label', function () {
        var views = makeIndicator([
            { title: 'A', complete: true },
            { title: 'B' },
            { title: 'C', error: 'Missing data' },
            { title: 'D', optional: true }
        ], 1).getStepViews();

        t.equal(views.length, 4);
        t.equal(views[0].cls.indexOf('nc-step-complete') !== -1, true);
        t.equal(views[1].cls.indexOf('nc-step-active') !== -1, true);
        t.equal(views[2].cls.indexOf('nc-step-error') !== -1, true);
        t.equal(views[3].cls.indexOf('nc-step-optional') !== -1, true);
        t.equal(views[1].label, 'Step 2 of 4: B, current step');
        t.equal(views[2].label, 'Step 3 of 4: C, has errors');
        t.equal(views[1].tabindex, 0);
        t.equal(views[0].tabindex, -1);
        t.equal(views[1].current, ' aria-current="step"');
    });

    t.test('indicator: the active step shows the check mark when it is complete', function () {
        var views = makeIndicator([{ title: 'A', complete: true, iconCls: 'x-fa fa-user' }, { title: 'B' }], 0).getStepViews();

        t.equal(views[0].cls.indexOf('nc-step-active') !== -1, true);
        t.equal(views[0].cls.indexOf('nc-step-complete') !== -1, true);
        t.equal(views[0].marker, '');
        t.equal(views[0].iconCls, '', 'the icon gives way to the check');
        t.equal(views[1].marker, 2);
    });

    t.test('indicator: description and error are linked to the button with aria-describedby', function () {
        var views = makeIndicator([
            { title: 'A' },
            { title: 'B', description: 'About you' },
            { title: 'C', error: 'Missing data' },
            { title: 'D', description: 'More', optional: true }
        ], 0).getStepViews();

        t.equal(views[0].describedBy, '', 'nothing to describe');
        t.equal(views[1].describedBy, ' aria-describedby="ind-desc1"');
        t.equal(views[2].describedBy, ' aria-describedby="ind-note2"');
        t.equal(views[3].describedBy, ' aria-describedby="ind-desc3 ind-note3"');
        t.equal(views[2].note, 'Missing data');
        t.equal(views[3].note, 'Optional');
    });

    t.test('indicator: the buttons are disabled when the steps cannot be picked', function () {
        var views = makeIndicator([{ title: 'A' }], 0, false).getStepViews();

        t.equal(views[0].disabled, ' disabled');
    });

    t.test('SASS: gaps are logical, colors have custom properties, the live region is hidden', function () {
        var scss = t.read('sass/src/stepper/StepIndicator.scss');

        t.equal(/margin-left|margin-right|padding-left|padding-right|text-align:\s*(left|right)/.test(scss),
            false, 'left/right');

        ['upcoming', 'active', 'complete', 'error', 'connector', 'muted', 'focus'].forEach(function (name) {
            t.equal(scss.indexOf('var(--nc-stepper-' + name + ', #{$nc-stepper-') !== -1, true, name);
        });

        t.equal(scss.indexOf('.nc-step-live') !== -1, true);
    });
};
