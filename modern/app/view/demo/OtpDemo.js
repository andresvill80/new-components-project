/**
 * Demo page of NC.otp.OtpField (Modern). The Classic app has the same sections so both
 * toolkits can be compared side by side.
 */
Ext.define('MyApp.view.demo.OtpDemo', {
    extend: 'Ext.Panel',
    xtype: 'demo-otp',

    requires: [
        'Ext.Button',
        'Ext.Toolbar',
        'Ext.field.Text',
        'Ext.form.Panel',
        'Ext.util.CSS',
        'NC.otp.OtpField',

        'MyApp.view.demo.OtpDemoController',
        'MyApp.view.demo.OtpDemoModel'
    ],

    controller: 'otpdemo',
    viewModel: 'otpdemo',

    title: 'OTP / PIN Field',
    scrollable: true,
    bodyPadding: 16,

    initialize: function () {
        var me = this;

        me.callParent();

        // Colors of the boxes on a dark page are set with CSS custom properties (see the docs).
        Ext.util.CSS.createStyleSheet(
            '.otp-demo-dark { background: #202124; --nc-otp-border: #80868b; ' +
            '--nc-otp-color: #e8eaed; --nc-otp-background: #303134; --nc-otp-focus: #8ab4f8; ' +
            '--nc-otp-locked-background: #3c4043; --nc-otp-separator: #9aa0a6; }',
            'demo-otp-dark');

        me.add([
            me.section('Kinds of field (change and complete go to the event log)', me.kinds()),
            me.section('Inside a form: submit, reset, binding', me.formDemo()),
            me.section('Prefilled, disabled and read only', me.states()),
            me.section('Methods', me.methods()),
            me.section('Right to left, no label (accessibleLabel names the group): the boxes keep ' +
                'their order', me.themed('otp-demo-rtl')),
            me.section('Dark background', me.themed('otp-demo-dark'))
        ]);
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'otp-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'otp-demo-hint',
            html: text
        };
    },

    /** An OTP field whose events go to the event log. */
    otp: function (config) {
        return Ext.apply({
            xtype: 'nc-otpfield',
            labelAlign: 'top',
            listeners: {
                change: 'onOtpChange',
                complete: 'onOtpComplete'
            }
        }, config);
    },

    kinds: function () {
        var me = this;

        return [
            me.hint('Type digits (they advance by themselves), use Backspace, the arrow keys, ' +
                'Home and End, or paste <code>12 34-56</code> into any box (a whole code always ' +
                'fills from the first). Type a full code, then select one box and type another ' +
                'digit: <code>complete</code> fires again.'),
            me.otp({
                label: '6-digit numeric code',
                length: 6
            }),
            me.otp({
                label: '4-digit masked PIN',
                length: 4,
                masked: true
            }),
            me.otp({
                label: '8-character alphanumeric code, separator after 4',
                length: 8,
                charType: 'alphanumeric',
                separatorAfter: 4
            })
        ];
    },

    formDemo: function () {
        var me = this;

        return [
            me.hint('The code is required: every box must be filled. Press Submit with an ' +
                'incomplete code to see the error.'),
            {
                xtype: 'formpanel',
                reference: 'form',
                items: [
                    {
                        xtype: 'textfield',
                        name: 'user',
                        label: 'User',
                        required: true
                    },
                    me.otp({
                        name: 'code',
                        label: 'Verification code',
                        required: true,
                        bind: '{code}'
                    })
                ],
                buttons: [
                    {
                        text: 'Reset',
                        handler: 'onReset'
                    },
                    {
                        text: 'Submit',
                        handler: 'onSubmit'
                    }
                ]
            },
            {
                xtype: 'component',
                bind: {
                    html: 'Bound value: <code>{code:htmlEncode}</code>'
                }
            }
        ];
    },

    states: function () {
        var me = this;

        return [
            me.otp({
                label: 'Prefilled',
                value: '482915'
            }),
            me.otp({
                label: 'Prefilled and masked',
                value: '2468',
                length: 4,
                masked: true
            }),
            me.otp({
                label: 'Disabled',
                value: '123456',
                disabled: true
            }),
            me.otp({
                label: 'Read only',
                value: '123456',
                readOnly: true
            })
        ];
    },

    methods: function () {
        var me = this;

        return [
            {
                xtype: 'toolbar',
                items: [
                    {
                        text: "setValue('123456')",
                        handler: 'onSetValue'
                    },
                    {
                        text: 'clear()',
                        handler: 'onClear'
                    },
                    {
                        text: 'focusBox(3)',
                        handler: 'onFocusBox'
                    },
                    {
                        text: 'Toggle separator (the focus stays)',
                        handler: 'onToggleSeparator'
                    }
                ]
            },
            me.otp({
                reference: 'methods',
                label: 'Controlled from the buttons'
            })
        ];
    },

    // A field with no label on a themed container.
    themed: function (userCls) {
        var me = this;

        return [{
            xtype: 'container',
            userCls: userCls,
            padding: 12,
            items: [
                me.otp({
                    accessibleLabel: 'Code on a themed page',
                    length: 6,
                    separatorAfter: 3
                })
            ]
        }];
    }
});
