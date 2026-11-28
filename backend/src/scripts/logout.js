// LEGACY: Instagram services deprecated
// import { browserManager } from '../services/instagram/browser.js';

async function logout() {
    console.log('Instagram logout script deprecated - service no longer active');
    return;
    let browser, page;

    try {
        // Since account is deleted from DB, just get a fresh browser instance
        console.log('Getting browser instance...');
        browser = await browserManager.getBrowser('temp-logout-session');
        page = await browserManager.getPage(browser);

        console.log('Navigating to Instagram...');
        await page.goto('https://www.instagram.com/', { waitUntil: 'networkidle2' });

        console.log('Clearing cookies...');
        // Clear all cookies
        const cookies = await page.cookies();
        if (cookies.length > 0) {
            await page.deleteCookie(...cookies);
        }

        console.log('Clearing local storage...');
        // Clear localStorage and sessionStorage
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
        });

        console.log('Navigating to logout URL...');
        // Navigate to logout URL for good measure
        await page.goto('https://www.instagram.com/accounts/logout/', {
            waitUntil: 'networkidle2',
            timeout: 10000
        });

        console.log('Verifying logout...');
        // Verify logout by checking the page
        await page.goto('https://www.instagram.com/', { waitUntil: 'networkidle2' });

        const isLoggedOut = await page.evaluate(() => {
            return document.querySelector('input[name="username"]') !== null ||
                window.location.pathname.includes('login') ||
                document.body.textContent.includes('Log in');
        });

        console.log('Logout verification:', isLoggedOut ? 'SUCCESS - Login form visible' : 'FAILED - Still logged in');

    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        // Clean up - close browser completely
        if (page) await page.close();
        if (browser) await browser.close();
        console.log('Browser closed');
    }
}

// Run the logout
logout();