// A fresh look at one question: may Dr. Von see the screen? A program that is already running can keep getting the old answer.
const k = require('koffi'); process.stdout.write(k.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics').func('bool CGPreflightScreenCaptureAccess()')() ? 'yes' : 'no');
